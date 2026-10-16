import {
  collection,
  doc,
  getDocs,
  getDocsFromCache,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import type { DocumentReference } from "firebase/firestore";
import { db } from "../lib/firebase";
import type { FlashcardCard } from "../flashcards/structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../flashcards/structure/FlashcardDeck";
import type { FlashcardNote } from "../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../flashcards/structure/FlashcardNotetype";
import type { FlashcardReviewLogEntry } from "../flashcards/structure/FlashcardReviewLogEntry";
import {
  createBuiltInNotetypes,
  createDefaultDeckConfigs,
  createDefaultDecks,
} from "../flashcards/defaults/BuiltInFlashcardDefaults";
import { normalizeFirestoreDates } from "./firestoreUtils";

/* Firestore access for flashcards. Collection names carry a "flashcard" prefix because
users/{uid}/notes already belongs to grammar notes.

Everything except the review log is held whole, client-side. This app has one user and a few
thousand cards, which fits comfortably in memory, and having all of it locally is what lets the
review screen and vocabulary table filter and sort without a query per keystroke. The review log
only grows, so it is read only when exporting history.

Keeping that cheap is the job of two layers (see getFlashcardCollection):
- a session copy, loaded once per visit to the app and shared by every page; every write below
  updates it, so pages can never disagree with what was saved;
- an incremental sync: every write stamps the document with a server timestamp (syncStamp), the
  browser keeps a persistent Firestore cache, and a new visit reads the cache and asks the server
  only for documents stamped since the last sync. A visit costs a handful of reads instead of one
  per note and card. */
const COLLECTIONS = {
  cards: "flashcardCards",
  deckConfigs: "flashcardDeckConfigs",
  decks: "flashcardDecks",
  notes: "flashcardNotes",
  notetypes: "flashcardNotetypes",
  reviewLog: "flashcardReviewLog",
} as const;

/* Firestore caps a batch at 500 writes. Staying under it with room to spare keeps one large save
(a migration, an import) from failing as a whole. */
const MAXIMUM_WRITES_PER_BATCH = 450;

export type FlashcardCollection = {
  cards: FlashcardCard[];
  deckConfigs: FlashcardDeckConfig[];
  decks: FlashcardDeck[];
  notes: FlashcardNote[];
  notetypes: FlashcardNotetype[];
};

function collectionRef(userId: string, name: string) {
  return collection(db, "users", userId, name);
}

function docRef(userId: string, name: string, id: string) {
  return doc(db, "users", userId, name, id);
}

async function fetchAll<T>(userId: string, name: string): Promise<T[]> {
  const snapshot = await getDocs(collectionRef(userId, name));

  return snapshot.docs.map((docSnap) => normalizeFirestoreDates(docSnap.data() as T));
}

/* A full read of every flashcard document from the server. Prefer getFlashcardCollection, which
uses this only when it has to. */
export async function fetchFlashcardCollection(userId: string): Promise<FlashcardCollection> {
  return (await readFlashcardCollectionFully(userId)).collection;
}

type PendingWrite =
  | { kind: "set"; ref: DocumentReference; data: object }
  | { kind: "delete"; ref: DocumentReference };

/* Commits writes in as few batches as the cap allows. Each batch is atomic on its own; a large
save that needs several batches is not atomic across them, which is acceptable only because
every caller writes idempotent documents (fixed ids) that a retry simply overwrites. */
async function commitWrites(writes: PendingWrite[], onProgress?: (written: number, total: number) => void): Promise<void> {
  for (let start = 0; start < writes.length; start += MAXIMUM_WRITES_PER_BATCH) {
    const batch = writeBatch(db);

    for (const write of writes.slice(start, start + MAXIMUM_WRITES_PER_BATCH)) {
      if (write.kind === "set") {
        /* The server's clock, not the device's, so incremental sync on another device compares
        like with like. */
        batch.set(write.ref, { ...write.data, syncStamp: serverTimestamp() });
      } else {
        batch.delete(write.ref);
      }
    }

    await batch.commit();
    onProgress?.(Math.min(writes.length, start + MAXIMUM_WRITES_PER_BATCH), writes.length);
  }
}

function setWrites<T extends { id: string }>(userId: string, name: string, items: T[]): PendingWrite[] {
  return items.map((item) => ({ kind: "set", ref: docRef(userId, name, item.id), data: item }));
}

/* Creates whatever built-in notetypes, decks and presets are missing. Existing
documents are never overwritten, so edits made to a built-in notetype's templates survive. */
export async function ensureFlashcardDefaults(
  userId: string,
  existing: FlashcardCollection
): Promise<FlashcardCollection> {
  const now = new Date();
  const notetypeIds = new Set(existing.notetypes.map((notetype) => notetype.id));
  const deckIds = new Set(existing.decks.map((deck) => deck.id));
  const missingNotetypes = createBuiltInNotetypes(now).filter((notetype) => !notetypeIds.has(notetype.id));
  const missingDecks = createDefaultDecks(now).filter((deck) => !deckIds.has(deck.id));
  const deckConfigIds = new Set(existing.deckConfigs.map((config) => config.id));
  const missingConfigs = createDefaultDeckConfigs().filter((config) => !deckConfigIds.has(config.id));

  if (missingNotetypes.length + missingDecks.length + missingConfigs.length === 0) {
    return existing;
  }

  await saveFlashcardChanges(userId, { deckConfigs: missingConfigs, decks: missingDecks, notetypes: missingNotetypes });

  return {
    ...existing,
    deckConfigs: [...existing.deckConfigs, ...missingConfigs],
    decks: [...existing.decks, ...missingDecks],
    notetypes: [...existing.notetypes, ...missingNotetypes],
  };
}

/* Every flashcard write goes through saveFlashcardChanges: a note with its new cards, a vocabulary
answer, an Anki import, a notetype with the cards a template change adds or removes, a deleted
deck with everything in it. One path means one write order and one place the session copy is
updated.

Review history is kept when notes or cards are deleted, as Anki does: it is the training data for
FSRS parameters, and a deleted card's reviews still say something about the user's memory. So the
log is only deleted from by name (deletedReviewLogEntryIds), which only undo does. */
export type FlashcardChanges = {
  cards?: FlashcardCard[];
  deckConfigs?: FlashcardDeckConfig[];
  decks?: FlashcardDeck[];
  deletedCardIds?: string[];
  deletedDeckConfigIds?: string[];
  deletedDeckIds?: string[];
  deletedNoteIds?: string[];
  deletedNotetypeIds?: string[];
  deletedReviewLogEntryIds?: string[];
  notes?: FlashcardNote[];
  notetypes?: FlashcardNotetype[];
  /* An answer saved with its card is one batch with it, so a card can never be rescheduled
  without the review that rescheduled it being recorded. */
  reviewLogEntries?: FlashcardReviewLogEntry[];
};

/* Structure is written before what refers to it and deletions go last, so if a large change spans
several batches and stops part-way, nothing is left pointing at a document that is gone. Ids are
deterministic, so running an interrupted save (an Anki import, a migration) again completes it
rather than duplicating anything. A change under the batch cap is a single atomic batch. */
export async function saveFlashcardChanges(
  userId: string,
  changes: FlashcardChanges,
  options: { onProgress?: (written: number, total: number) => void } = {}
): Promise<void> {
  const remove = (name: string, ids: string[] = []) =>
    ids.map((id): PendingWrite => ({ kind: "delete", ref: docRef(userId, name, id) }));

  await commitWrites([
    ...setWrites(userId, COLLECTIONS.deckConfigs, changes.deckConfigs ?? []),
    ...setWrites(userId, COLLECTIONS.notetypes, changes.notetypes ?? []),
    ...setWrites(userId, COLLECTIONS.decks, changes.decks ?? []),
    ...setWrites(userId, COLLECTIONS.notes, changes.notes ?? []),
    ...setWrites(userId, COLLECTIONS.cards, changes.cards ?? []),
    ...setWrites(userId, COLLECTIONS.reviewLog, changes.reviewLogEntries ?? []),
    ...remove(COLLECTIONS.reviewLog, changes.deletedReviewLogEntryIds),
    ...remove(COLLECTIONS.cards, changes.deletedCardIds),
    ...remove(COLLECTIONS.notes, changes.deletedNoteIds),
    ...remove(COLLECTIONS.notetypes, changes.deletedNotetypeIds),
    ...remove(COLLECTIONS.decks, changes.deletedDeckIds),
    ...remove(COLLECTIONS.deckConfigs, changes.deletedDeckConfigIds),
  ], options.onProgress);

  updateSession(
    userId,
    { cards: changes.cards, deckConfigs: changes.deckConfigs, decks: changes.decks, notes: changes.notes, notetypes: changes.notetypes },
    {
      cardIds: changes.deletedCardIds,
      deckConfigIds: changes.deletedDeckConfigIds,
      deckIds: changes.deletedDeckIds,
      noteIds: changes.deletedNoteIds,
      notetypeIds: changes.deletedNotetypeIds,
    }
  );
}

/* An answer on the review screen: the card, its history entry and the decks whose daily counters
it used, in one batch. If any part failed alone, the daily limits would drift from the reviews
that were actually done. */
export function saveReviewAnswer(
  userId: string,
  card: FlashcardCard,
  reviewLogEntry: FlashcardReviewLogEntry,
  updatedDecks: FlashcardDeck[]
): Promise<void> {
  return saveFlashcardChanges(userId, { cards: [card], decks: updatedDecks, reviewLogEntries: [reviewLogEntry] });
}

/* Undoing an answer is its exact inverse: the card and decks go back to how they were, and the
history entry is removed — an undone answer never happened, so it must not train FSRS. */
export function undoReviewAnswer(
  userId: string,
  previousCard: FlashcardCard,
  reviewLogEntryId: string,
  previousDecks: FlashcardDeck[]
): Promise<void> {
  return saveFlashcardChanges(userId, { cards: [previousCard], decks: previousDecks, deletedReviewLogEntryIds: [reviewLogEntryId] });
}

/* Points review history at a card's new id after Change Note Type re-keys it, so the card keeps
its past in exports and statistics. Only the affected entries are read, 30 card ids per query. */
export async function moveReviewLogEntries(userId: string, cardIdChanges: Map<string, string>): Promise<number> {
  const oldIds = [...cardIdChanges.keys()];
  const moved: FlashcardReviewLogEntry[] = [];

  for (let start = 0; start < oldIds.length; start += 30) {
    const snapshot = await getDocs(query(collectionRef(userId, COLLECTIONS.reviewLog), where("cardId", "in", oldIds.slice(start, start + 30))));

    for (const entry of snapshot.docs) {
      const data = normalizeFirestoreDates(entry.data()) as FlashcardReviewLogEntry;

      moved.push({ ...data, cardId: cardIdChanges.get(data.cardId) ?? data.cardId });
    }
  }

  await saveFlashcardChanges(userId, { reviewLogEntries: moved });

  return moved.length;
}

/* The whole review history, for exporting with scheduling. */
export async function fetchReviewLog(userId: string): Promise<FlashcardReviewLogEntry[]> {
  return fetchAll<FlashcardReviewLogEntry>(userId, COLLECTIONS.reviewLog);
}

/* ---------------- session copy + incremental sync ---------------- */

const FULL_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;
/* Not needed for correctness (see SyncCursors); a few documents read twice is cheap insurance. */
const SYNC_OVERLAP_MS = 5 * 60 * 1000;
const SYNCED_COLLECTIONS = [COLLECTIONS.cards, COLLECTIONS.deckConfigs, COLLECTIONS.decks, COLLECTIONS.notes, COLLECTIONS.notetypes] as const;

type SyncedCollection = (typeof SYNCED_COLLECTIONS)[number];

/* Where the next incremental read starts, per collection: the newest syncStamp a server query
has returned. Those are the server's clock, never this device's, so a device whose clock is off
cannot skip another device's writes. A query sees every commit up to the moment it runs, so
nothing committed later can carry an earlier stamp.

Per collection, because each is read at a slightly different moment and one shared maximum could
pass a commit to a collection read earlier. And only from server queries: the cache also holds
this device's own later writes, and counting those could pass another device's write made just
before them. A collection with no cursor yet is read from the beginning. */
type SyncCursors = Partial<Record<SyncedCollection, number>>;

/* lastFullSyncMs is this device's clock on purpose: it only decides when a day has passed. */
type SyncState = { cursorsMs: SyncCursors; lastFullSyncMs: number };

function syncStateKey(userId: string): string {
  return `learnkr.flashcardSync.${userId}`;
}

/* State written before cursors existed held only device times, which cannot be trusted as a
cursor, so it reads as none and that visit does a full read. */
function readSyncState(userId: string): SyncState | null {
  try {
    const raw = window.localStorage.getItem(syncStateKey(userId));
    const parsed = raw ? (JSON.parse(raw) as Partial<SyncState>) : null;

    if (!parsed || typeof parsed.lastFullSyncMs !== "number" || typeof parsed.cursorsMs !== "object" || parsed.cursorsMs === null) {
      return null;
    }

    return { cursorsMs: parsed.cursorsMs, lastFullSyncMs: parsed.lastFullSyncMs };
  } catch {
    return null;
  }
}

function getSyncStampMs(data: { syncStamp?: unknown }): number | null {
  return data.syncStamp instanceof Timestamp ? data.syncStamp.toMillis() : null;
}

/* The newest stamp among documents a server query returned, or the previous cursor if none is newer. */
function advanceCursor(previousMs: number | undefined, docs: Array<{ data(): object }>): number | undefined {
  let cursorMs = previousMs;

  for (const docSnap of docs) {
    const stampMs = getSyncStampMs(docSnap.data());

    if (stampMs !== null && (cursorMs === undefined || stampMs > cursorMs)) {
      cursorMs = stampMs;
    }
  }

  return cursorMs;
}

function writeSyncState(userId: string, state: SyncState): void {
  try {
    window.localStorage.setItem(syncStateKey(userId), JSON.stringify(state));
  } catch {
    /* Without stored sync state the next visit simply does a full read. */
  }
}

type CollectionKey = keyof FlashcardCollection;

const KEY_BY_COLLECTION: Record<(typeof SYNCED_COLLECTIONS)[number], CollectionKey> = {
  [COLLECTIONS.cards]: "cards",
  [COLLECTIONS.deckConfigs]: "deckConfigs",
  [COLLECTIONS.decks]: "decks",
  [COLLECTIONS.notes]: "notes",
  [COLLECTIONS.notetypes]: "notetypes",
};

type SyncedRead = { collection: FlashcardCollection; cursorsMs: SyncCursors };

function emptyCollection(): FlashcardCollection {
  return { cards: [], deckConfigs: [], decks: [], notes: [], notetypes: [] };
}

/* Every synced collection read whole from the server, with the cursors that read establishes. */
async function readFlashcardCollectionFully(userId: string): Promise<SyncedRead> {
  const result: SyncedRead = { collection: emptyCollection(), cursorsMs: {} };

  await Promise.all(SYNCED_COLLECTIONS.map(async (name) => {
    const snapshot = await getDocs(collectionRef(userId, name));

    (result.collection as Record<CollectionKey, unknown[]>)[KEY_BY_COLLECTION[name]] =
      snapshot.docs.map((docSnap) => normalizeFirestoreDates(docSnap.data()));
    result.cursorsMs[name] = advanceCursor(undefined, snapshot.docs);
  }));

  return result;
}

/* Cache first, then only what the server stamped after each collection's cursor. Throws if the
persistent cache is unavailable, in which case the caller falls back to a full read. */
async function readFlashcardCollectionIncrementally(userId: string, previous: SyncCursors): Promise<SyncedRead> {
  const result: SyncedRead = { collection: emptyCollection(), cursorsMs: {} };

  await Promise.all(SYNCED_COLLECTIONS.map(async (name) => {
    const since = Timestamp.fromMillis(Math.max(0, (previous[name] ?? 0) - SYNC_OVERLAP_MS));
    const [cached, changed] = await Promise.all([
      getDocsFromCache(collectionRef(userId, name)),
      getDocs(query(collectionRef(userId, name), where("syncStamp", ">", since))),
    ]);
    const byId = new Map<string, unknown>();

    for (const snapshot of [cached, changed]) {
      for (const docSnap of snapshot.docs) {
        byId.set(docSnap.id, normalizeFirestoreDates(docSnap.data()));
      }
    }

    (result.collection as Record<CollectionKey, unknown[]>)[KEY_BY_COLLECTION[name]] = [...byId.values()];
    result.cursorsMs[name] = advanceCursor(previous[name], changed.docs);
  }));

  return result;
}

let session: { collection: FlashcardCollection; userId: string } | null = null;
let sessionLoad: { promise: Promise<FlashcardCollection>; userId: string } | null = null;

/* The flashcard collection for this visit. The first call loads it — incrementally when this
browser has synced before, fully when it never has, when the last full read is over a day old
(that also clears out anything deleted on another device), or when forceFullRefresh is set (the
pages' Refresh buttons). Later calls return the session copy without touching Firestore. */
export async function getFlashcardCollection(
  userId: string,
  options: { forceFullRefresh?: boolean } = {}
): Promise<FlashcardCollection> {
  if (!options.forceFullRefresh) {
    if (session?.userId === userId) {
      return session.collection;
    }

    if (sessionLoad?.userId === userId) {
      return sessionLoad.promise;
    }
  }

  const promise = (async () => {
    const startedMs = Date.now();
    const state = readSyncState(userId);
    const needsFullRead = options.forceFullRefresh || state === null || startedMs - state.lastFullSyncMs > FULL_REFRESH_INTERVAL_MS;
    let read: SyncedRead;
    let wasFull = needsFullRead;

    if (needsFullRead) {
      read = await readFlashcardCollectionFully(userId);
    } else {
      try {
        read = await readFlashcardCollectionIncrementally(userId, state!.cursorsMs);
      } catch (error) {
        console.warn("Incremental flashcard sync unavailable; reading everything.", error);
        read = await readFlashcardCollectionFully(userId);
        wasFull = true;
      }
    }

    /* Writes made here (missing defaults) are this device's own and do not move the cursors. */
    const withDefaults = await ensureFlashcardDefaults(userId, read.collection);

    writeSyncState(userId, {
      cursorsMs: read.cursorsMs,
      lastFullSyncMs: wasFull ? startedMs : state!.lastFullSyncMs,
    });
    session = { collection: withDefaults, userId };

    return withDefaults;
  })();

  sessionLoad = { promise, userId };

  try {
    return await promise;
  } finally {
    if (sessionLoad?.promise === promise) {
      sessionLoad = null;
    }
  }
}

/* Forgets the session copy, so the next getFlashcardCollection loads the way a fresh visit would.
For the emulator tests, which play several visits in one process; the app never needs it. */
export function resetFlashcardSession(): void {
  session = null;
  sessionLoad = null;
}

function upsertById<T extends { id: string }>(existing: T[], updates: T[]): T[] {
  if (updates.length === 0) {
    return existing;
  }

  const byId = new Map(existing.map((item) => [item.id, item]));

  for (const item of updates) {
    byId.set(item.id, item);
  }

  return [...byId.values()];
}

/* Applies a successful write to the session copy. New arrays every time, so React state holding
the previous ones sees a change. */
function updateSession(
  userId: string,
  changes: Partial<FlashcardCollection>,
  removed: { cardIds?: string[]; deckConfigIds?: string[]; deckIds?: string[]; noteIds?: string[]; notetypeIds?: string[] } = {}
): void {
  if (session?.userId !== userId) {
    return;
  }

  const removedCards = new Set(removed.cardIds ?? []);
  const removedNotes = new Set(removed.noteIds ?? []);
  const removedNotetypes = new Set(removed.notetypeIds ?? []);
  const removedDecks = new Set(removed.deckIds ?? []);
  const removedDeckConfigs = new Set(removed.deckConfigIds ?? []);
  const current = session.collection;

  session = {
    collection: {
      cards: upsertById(current.cards, changes.cards ?? []).filter((card) => !removedCards.has(card.id)),
      deckConfigs: upsertById(current.deckConfigs, changes.deckConfigs ?? []).filter((config) => !removedDeckConfigs.has(config.id)),
      decks: upsertById(current.decks, changes.decks ?? []).filter((deck) => !removedDecks.has(deck.id)),
      notes: upsertById(current.notes, changes.notes ?? []).filter((note) => !removedNotes.has(note.id)),
      notetypes: upsertById(current.notetypes, changes.notetypes ?? []).filter((notetype) => !removedNotetypes.has(notetype.id)),
    },
    userId,
  };
}
