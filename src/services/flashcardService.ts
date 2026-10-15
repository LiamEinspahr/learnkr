import {
  collection,
  doc,
  getDocs,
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

Everything except the review log is loaded whole. This app has one user and a few thousand cards
at most, which fits comfortably in memory, and having all of it client-side is what lets the
review screen and browser filter and sort without a query per keystroke. The review log only
grows, so it is read per card when something needs history. */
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

export async function fetchFlashcardCollection(userId: string): Promise<FlashcardCollection> {
  const [cards, deckConfigs, decks, notes, notetypes] = await Promise.all([
    fetchAll<FlashcardCard>(userId, COLLECTIONS.cards),
    fetchAll<FlashcardDeckConfig>(userId, COLLECTIONS.deckConfigs),
    fetchAll<FlashcardDeck>(userId, COLLECTIONS.decks),
    fetchAll<FlashcardNote>(userId, COLLECTIONS.notes),
    fetchAll<FlashcardNotetype>(userId, COLLECTIONS.notetypes),
  ]);

  return { cards, deckConfigs, decks, notes, notetypes };
}

type PendingWrite =
  | { kind: "set"; ref: DocumentReference; data: object }
  | { kind: "delete"; ref: DocumentReference };

/* Commits writes in as few batches as the cap allows. Each batch is atomic on its own; a large
save that needs several batches is not atomic across them, which is acceptable only because
every caller writes idempotent documents (fixed ids) that a retry simply overwrites. */
async function commitWrites(writes: PendingWrite[]): Promise<void> {
  for (let start = 0; start < writes.length; start += MAXIMUM_WRITES_PER_BATCH) {
    const batch = writeBatch(db);

    for (const write of writes.slice(start, start + MAXIMUM_WRITES_PER_BATCH)) {
      if (write.kind === "set") {
        batch.set(write.ref, write.data);
      } else {
        batch.delete(write.ref);
      }
    }

    await batch.commit();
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

  await commitWrites([
    ...setWrites(userId, COLLECTIONS.notetypes, missingNotetypes),
    ...setWrites(userId, COLLECTIONS.decks, missingDecks),
    ...setWrites(userId, COLLECTIONS.deckConfigs, missingConfigs),
  ]);

  return {
    ...existing,
    deckConfigs: [...existing.deckConfigs, ...missingConfigs],
    decks: [...existing.decks, ...missingDecks],
    notetypes: [...existing.notetypes, ...missingNotetypes],
  };
}

export async function saveNotesAndCards(
  userId: string,
  notes: FlashcardNote[],
  cards: FlashcardCard[],
  reviewLogEntries: FlashcardReviewLogEntry[] = []
): Promise<void> {
  await commitWrites([
    ...setWrites(userId, COLLECTIONS.notes, notes),
    ...setWrites(userId, COLLECTIONS.cards, cards),
    ...setWrites(userId, COLLECTIONS.reviewLog, reviewLogEntries),
  ]);
}

/* Review history is kept when notes are deleted, as Anki does: it is the training data for
FSRS parameters, and a deleted card's reviews still say something about the user's memory. */
export async function deleteNotesAndCards(
  userId: string,
  noteIds: string[],
  cardIds: string[]
): Promise<void> {
  await commitWrites([
    ...noteIds.map((id): PendingWrite => ({ kind: "delete", ref: docRef(userId, COLLECTIONS.notes, id) })),
    ...cardIds.map((id): PendingWrite => ({ kind: "delete", ref: docRef(userId, COLLECTIONS.cards, id) })),
  ]);
}

/* An answer moves the card and appends to its history in one batch, so a card can never be
rescheduled without the review that rescheduled it being recorded. */
export async function saveAnsweredCards(
  userId: string,
  answers: Array<{ card: FlashcardCard; reviewLogEntry: FlashcardReviewLogEntry }>
): Promise<void> {
  await commitWrites(answers.flatMap(({ card, reviewLogEntry }): PendingWrite[] => [
    { kind: "set", ref: docRef(userId, COLLECTIONS.cards, card.id), data: card },
    { kind: "set", ref: docRef(userId, COLLECTIONS.reviewLog, reviewLogEntry.id), data: reviewLogEntry },
  ]));
}

/* An answer on the review screen: the card, its history entry and the decks whose daily counters
it used, in one batch. If any part failed alone, the daily limits would drift from the reviews
that were actually done. */
export async function saveReviewAnswer(
  userId: string,
  card: FlashcardCard,
  reviewLogEntry: FlashcardReviewLogEntry,
  updatedDecks: FlashcardDeck[]
): Promise<void> {
  await commitWrites([
    { kind: "set", ref: docRef(userId, COLLECTIONS.cards, card.id), data: card },
    { kind: "set", ref: docRef(userId, COLLECTIONS.reviewLog, reviewLogEntry.id), data: reviewLogEntry },
    ...setWrites(userId, COLLECTIONS.decks, updatedDecks),
  ]);
}

/* Undoing an answer is its exact inverse: the card and decks go back to how they were, and the
history entry is removed — an undone answer never happened, so it must not train FSRS. */
export async function undoReviewAnswer(
  userId: string,
  previousCard: FlashcardCard,
  reviewLogEntryId: string,
  previousDecks: FlashcardDeck[]
): Promise<void> {
  await commitWrites([
    { kind: "set", ref: docRef(userId, COLLECTIONS.cards, previousCard.id), data: previousCard },
    { kind: "delete", ref: docRef(userId, COLLECTIONS.reviewLog, reviewLogEntryId) },
    ...setWrites(userId, COLLECTIONS.decks, previousDecks),
  ]);
}
