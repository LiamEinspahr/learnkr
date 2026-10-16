import { getMemoryStateForInterval, normalizeFsrsParameters } from "../cycle/fsrs/Fsrs";
import { DEFAULT_ROLLOVER_HOUR, getStudyDaysBetween } from "../cycle/scheduling/StudyDay";
import { createDefaultDeckConfig, DEFAULT_DECK_CONFIG_ID, DEFAULT_DECK_ID } from "../defaults/BuiltInFlashcardDefaults";
import { buildCardId } from "../structure/FlashcardCard";
import type { FlashcardCard, FlashcardCardState } from "../structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../structure/FlashcardDeck";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import type { FlashcardRating, FlashcardReviewLogEntry } from "../structure/FlashcardReviewLogEntry";
import type { AnkiCardRow, AnkiCollection, AnkiNotetype, AnkiRevlogRow } from "./AnkiCollectionReader";
import { extractMediaReferences } from "./AnkiMediaReferences";

/* Anki collection → LearnKR documents. Pure: no Firestore, no Storage, no SQLite — the
orchestrator reads the package and saves the result.

Identity: every imported document takes its id from Anki's ("anki-<id>"), so importing the same
deck again lands on the same documents. Notes are additionally matched by Anki's guid, which is
what Anki itself matches on, so a note re-exported from another Anki profile is still recognised.

Re-import never overwrites what LearnKR already has, except a note's fields when the Anki copy is
newer: notetypes, decks and presets that exist are kept as they are (you may have edited them), and
existing cards keep their schedule. */

export type AnkiImportOptions = {
    /* Bring review history and current scheduling. Off: every card arrives as new. */
    withScheduling: boolean;
};

export type ExistingCollection = {
    cards: FlashcardCard[];
    deckConfigs: FlashcardDeckConfig[];
    decks: FlashcardDeck[];
    notes: FlashcardNote[];
    notetypes: FlashcardNotetype[];
};

export type AnkiImportStatistics = {
    cardsAdded: number;
    decksAdded: number;
    deckConfigsAdded: number;
    notesAdded: number;
    notesSkipped: number;
    notesUpdated: number;
    notetypesAdded: number;
    reviewLogEntries: number;
};

export type AnkiImportPlan = {
    cards: FlashcardCard[];
    deckConfigs: FlashcardDeckConfig[];
    decks: FlashcardDeck[];
    /* Every local media filename the imported notes and templates reference. */
    mediaNames: string[];
    notes: FlashcardNote[];
    notetypes: FlashcardNotetype[];
    reviewLogEntries: FlashcardReviewLogEntry[];
    statistics: AnkiImportStatistics;
};

export const ankiId = (id: string | number) => `anki-${id}`;

export function mapDeckId(ankiDeckId: string | number): string {
    return String(ankiDeckId) === "1" ? DEFAULT_DECK_ID : ankiId(ankiDeckId);
}

function fieldIdFor(field: AnkiNotetype["fields"][number]): string {
    return field.configId ? ankiId(field.configId) : `field-${field.ord}`;
}

function templateIdFor(template: AnkiNotetype["templates"][number]): string {
    return template.configId ? ankiId(template.configId) : `template-${template.ord}`;
}

export function mapNotetype(source: AnkiNotetype, now: Date): FlashcardNotetype {
    const fields = source.fields.map((field) => ({ description: field.description, id: fieldIdFor(field), name: field.name }));

    return {
        createdAt: now,
        css: source.css,
        fields,
        id: ankiId(source.id),
        isBuiltIn: false,
        kind: source.kind === 1 ? "cloze" : "standard",
        modifiedAt: now,
        name: source.name,
        sortFieldId: fields[source.sortFieldIndex]?.id ?? fields[0]?.id ?? "",
        templates: source.templates.map((template) => ({
            answerFormat: template.answerFormat,
            engineVariants: null,
            id: templateIdFor(template),
            name: template.name,
            questionFormat: template.questionFormat,
        })),
    };
}

/* Anki review due dates are day numbers counted from the collection's creation day. Day N is the
study day that begins on the creation date + N; in LearnKR that is the same calendar date at
LearnKR's own rollover hour. */
export function ankiDayToDate(creationSeconds: number, dayNumber: number): Date {
    const created = new Date(creationSeconds * 1000);

    return new Date(created.getFullYear(), created.getMonth(), created.getDate() + dayNumber, DEFAULT_ROLLOVER_HOUR, 0, 0, 0);
}

function parseCardData(data: string): { d?: number; lrt?: number; s?: number } {
    try {
        return data ? (JSON.parse(data) as { d?: number; lrt?: number; s?: number }) : {};
    } catch {
        return {};
    }
}

function cardStateFor(type: number): FlashcardCardState {
    return type === 1 ? "learning" : type === 2 ? "review" : type === 3 ? "relearning" : "new";
}

/* Card → template id: a cloze card is its deletion number ("c3"), any other card its template. */
function templateIdForCard(notetype: AnkiNotetype, card: AnkiCardRow): string | null {
    if (notetype.kind === 1) {
        return `c${card.ord + 1}`;
    }

    const template = notetype.templates.find((candidate) => candidate.ord === card.ord);

    return template ? templateIdFor(template) : null;
}

function mapCard(input: {
    card: AnkiCardRow;
    collection: AnkiCollection;
    deckId: string;
    fsrsParameters: number[];
    lastReviewMs: number | null;
    noteId: string;
    notetypeId: string;
    now: Date;
    position: number;
    templateId: string;
    withScheduling: boolean;
}): FlashcardCard {
    const { card, collection } = input;
    const base: FlashcardCard = {
        buriedUntil: null,
        createdAt: input.now,
        deckId: input.deckId,
        difficulty: null,
        due: null,
        flag: card.flags & 7,
        id: buildCardId(input.noteId, input.templateId),
        intervalDays: 0,
        isSuspended: card.queue === -1,
        lapses: 0,
        lastReviewedAt: null,
        modifiedAt: input.now,
        noteId: input.noteId,
        notetypeId: input.notetypeId,
        position: input.position,
        remainingSteps: 0,
        reps: 0,
        stability: null,
        state: "new",
        templateId: input.templateId,
    };

    if (!input.withScheduling || card.type === 0) {
        return base;
    }

    /* A card sitting in a filtered deck belongs to its home deck, with its real due date in odue. */
    const due = card.odid !== 0 && card.odue !== 0 ? card.odue : card.due;
    const state = cardStateFor(card.type);
    const data = parseCardData(card.data);
    let dueDate: Date;

    if (card.queue === 1 || (state !== "review" && due > 1_000_000_000)) {
        dueDate = new Date(due * 1000); // intraday learning: epoch seconds
    } else {
        dueDate = ankiDayToDate(collection.creationSeconds, due); // review / interday learning: day number
    }

    let stability = typeof data.s === "number" ? data.s : null;
    let difficulty = typeof data.d === "number" ? data.d : null;

    /* A card scheduled by SM-2 (an older Anki, or FSRS never enabled) carries no memory state. Left
    empty, FSRS would treat a 200-day card as brand new on its next answer; seeding from the
    interval keeps its spacing (at 90% retention stability equals the interval). */
    if (stability === null && card.ivl > 0 && (state === "review" || state === "relearning")) {
        const seeded = getMemoryStateForInterval(normalizeFsrsParameters(input.fsrsParameters), card.ivl, 0.9);

        stability = seeded.stability;
        difficulty = seeded.difficulty;
    }

    const lastReviewedAt = typeof data.lrt === "number"
        ? new Date(data.lrt * 1000)
        : input.lastReviewMs !== null ? new Date(input.lastReviewMs) : null;

    return {
        ...base,
        difficulty,
        due: dueDate,
        intervalDays: Math.max(0, card.ivl),
        lapses: card.lapses,
        lastReviewedAt,
        remainingSteps: state === "learning" || state === "relearning" ? card.left % 1000 : 0,
        reps: card.reps,
        stability,
        state,
    };
}

function revlogKind(type: number): FlashcardReviewLogEntry["kind"] {
    if (type === 0) return "learn";
    if (type === 1 || type === 3) return "review";
    if (type === 2) return "relearn";

    return "manual";
}

function mapRevlog(entries: AnkiRevlogRow[], cardId: string, noteId: string): FlashcardReviewLogEntry[] {
    let previous: Date | null = null;

    return entries.map((entry) => {
        const reviewedAt = new Date(entry.id);
        const kind = revlogKind(entry.type);
        const isLapse = entry.type === 1 && entry.ease === 1;
        const stateBefore: FlashcardCardState =
            entry.type === 0 ? (entry.lastIvl === 0 ? "new" : "learning") : entry.type === 2 ? "relearning" : "review";
        const stateAfter: FlashcardCardState =
            entry.ivl < 0 ? (entry.type === 2 || isLapse ? "relearning" : "learning") : entry.ivl > 0 ? "review" : kind === "manual" ? "new" : stateBefore;
        const elapsedDays = previous === null ? 0 : Math.max(0, getStudyDaysBetween(previous, reviewedAt));

        if (kind !== "manual") {
            previous = reviewedAt;
        }

        return {
            cardId,
            difficultyAfter: null,
            elapsedDays,
            engineSnapshot: null,
            id: `${entry.id}-${cardId}`,
            kind,
            noteId,
            rating: entry.ease >= 1 && entry.ease <= 4 ? (entry.ease as FlashcardRating) : null,
            reviewedAt,
            scheduledDays: entry.ivl > 0 ? entry.ivl : 0,
            scheduledSeconds: entry.ivl < 0 ? -entry.ivl : 0,
            stabilityAfter: null,
            stateAfter,
            stateBefore,
            timeTakenMs: Math.max(0, entry.time),
        };
    });
}

function mapDeckConfig(source: AnkiCollection["deckConfigs"][number]): FlashcardDeckConfig {
    const defaults = createDefaultDeckConfig();

    return {
        desiredRetention: source.desiredRetention || defaults.desiredRetention,
        fsrsParameters: source.fsrsParameters.length ? source.fsrsParameters : defaults.fsrsParameters,
        id: ankiId(source.id),
        learningStepsMinutes: source.learnSteps,
        maximumIntervalDays: source.maximumInterval || defaults.maximumIntervalDays,
        name: `${source.name} (Anki)`,
        newCardsPerDay: source.newPerDay,
        relearningStepsMinutes: source.relearnSteps,
        reviewsPerDay: source.reviewsPerDay,
    };
}

export function buildAnkiImportPlan(
    collection: AnkiCollection,
    existing: ExistingCollection,
    options: AnkiImportOptions,
    now: Date = new Date()
): AnkiImportPlan {
    const statistics: AnkiImportStatistics = {
        cardsAdded: 0, decksAdded: 0, deckConfigsAdded: 0, notesAdded: 0, notesSkipped: 0, notesUpdated: 0, notetypesAdded: 0, reviewLogEntries: 0,
    };
    const plan: AnkiImportPlan = { cards: [], deckConfigs: [], decks: [], mediaNames: [], notes: [], notetypes: [], reviewLogEntries: [], statistics };
    const existingNotetypeIds = new Set(existing.notetypes.map((notetype) => notetype.id));
    const existingDeckIds = new Set(existing.decks.map((deck) => deck.id));
    const existingConfigIds = new Set(existing.deckConfigs.map((config) => config.id));
    const existingNotesByGuid = new Map(existing.notes.filter((note) => note.guid).map((note) => [note.guid!, note]));
    const existingNoteIds = new Set(existing.notes.map((note) => note.id));
    const notetypesById = new Map(collection.notetypes.map((notetype) => [notetype.id, notetype]));
    const configsById = new Map(collection.deckConfigs.map((config) => [config.id, config]));
    const decksById = new Map(collection.decks.map((deck) => [deck.id, deck]));
    const mediaNames = new Set<string>();

    /* Notetypes actually used by notes in the package (packages can carry unused ones). */
    const usedNotetypeIds = new Set(collection.notes.map((note) => String(note.mid)));

    for (const source of collection.notetypes) {
        if (!usedNotetypeIds.has(source.id)) {
            continue;
        }

        for (const template of source.templates) {
            extractMediaReferences(template.questionFormat + template.answerFormat).forEach((name) => mediaNames.add(name));
        }

        if (!existingNotetypeIds.has(ankiId(source.id))) {
            plan.notetypes.push(mapNotetype(source, now));
            statistics.notetypesAdded += 1;
        }
    }

    /* Decks: every regular deck in the package, empty ones included — a collection's deck tree is
part of how it is organised. Filtered decks are skipped; their cards belong to their home decks.
Anki's Default deck is only brought over when it holds cards, as Anki itself hides it otherwise. */
    const defaultHasCards = collection.cards.some((card) => String(card.odid !== 0 ? card.odid : card.did) === "1");

    const fsrsParametersForDeck = new Map<string, number[]>();

    for (const deck of collection.decks) {
        if (deck.isFiltered || (deck.id === "1" && !defaultHasCards)) {
            continue;
        }

        const sourceConfig = configsById.get(deck.configId);
        let deckConfigId = DEFAULT_DECK_CONFIG_ID;

        fsrsParametersForDeck.set(deck.id, sourceConfig?.fsrsParameters ?? []);

        if (options.withScheduling && sourceConfig) {
            deckConfigId = ankiId(sourceConfig.id);

            if (!existingConfigIds.has(deckConfigId) && !plan.deckConfigs.some((config) => config.id === deckConfigId)) {
                plan.deckConfigs.push(mapDeckConfig(sourceConfig));
                statistics.deckConfigsAdded += 1;
            }
        }

        const id = mapDeckId(deck.id);

        if (!existingDeckIds.has(id)) {
            plan.decks.push({ createdAt: now, dailyCounts: null, deckConfigId, description: deck.description, id, modifiedAt: now, name: deck.name });
            statistics.decksAdded += 1;
        }
    }

    /* New cards keep their Anki order, appended after LearnKR's existing new cards. */
    const positionOffset = existing.cards.reduce((highest, card) => Math.max(highest, card.position), 0);
    const lowestAnkiPosition = collection.cards.filter((card) => card.type === 0).reduce((lowest, card) => Math.min(lowest, card.due), Number.POSITIVE_INFINITY);
    const revlogByCard = new Map<number, AnkiRevlogRow[]>();

    for (const entry of collection.revlog) {
        const list = revlogByCard.get(entry.cid) ?? [];

        list.push(entry);
        revlogByCard.set(entry.cid, list);
    }

    const cardsByNote = new Map<number, AnkiCardRow[]>();

    for (const card of collection.cards) {
        const list = cardsByNote.get(card.nid) ?? [];

        list.push(card);
        cardsByNote.set(card.nid, list);
    }

    for (const source of collection.notes) {
        const ankiNotetype = notetypesById.get(String(source.mid));

        if (!ankiNotetype) {
            statistics.notesSkipped += 1;
            continue;
        }

        const notetypeId = ankiId(ankiNotetype.id);
        const values = source.flds.split("\x1f");
        const fields: Record<string, string> = {};

        ankiNotetype.fields.forEach((field, index) => {
            fields[fieldIdFor(field)] = values[index] ?? "";
        });

        extractMediaReferences(source.flds).forEach((name) => mediaNames.add(name));

        const tags = source.tags.trim().split(/\s+/).filter(Boolean);
        const sourceModified = new Date(source.mod * 1000);
        const match = existingNotesByGuid.get(source.guid);

        if (match) {
            if (sourceModified.getTime() > match.modifiedAt.getTime() && match.notetypeId === notetypeId) {
                plan.notes.push({ ...match, fields, modifiedAt: sourceModified, tags });
                statistics.notesUpdated += 1;
            } else {
                statistics.notesSkipped += 1;
            }

            continue;
        }

        const noteId = ankiId(source.id);

        if (existingNoteIds.has(noteId)) {
            statistics.notesSkipped += 1;
            continue;
        }

        plan.notes.push({
            createdAt: new Date(source.id),
            engineInstructions: null,
            fields,
            guid: source.guid,
            id: noteId,
            modifiedAt: sourceModified,
            notetypeId,
            tags,
        });
        statistics.notesAdded += 1;

        for (const card of cardsByNote.get(source.id) ?? []) {
            const templateId = templateIdForCard(ankiNotetype, card);
            const homeDeck = decksById.get(String(card.odid !== 0 ? card.odid : card.did));

            if (templateId === null) {
                continue;
            }

            const cardRevlog = options.withScheduling ? (revlogByCard.get(card.id) ?? []) : [];
            const answered = cardRevlog.filter((entry) => entry.type <= 3 && entry.ease > 0);
            const mapped = mapCard({
                card,
                collection,
                deckId: homeDeck && !homeDeck.isFiltered ? mapDeckId(homeDeck.id) : DEFAULT_DECK_ID,
                fsrsParameters: fsrsParametersForDeck.get(homeDeck?.id ?? "") ?? [],
                lastReviewMs: answered.length ? answered[answered.length - 1].id : null,
                noteId,
                notetypeId,
                now,
                position: positionOffset + 1 + (card.type === 0 && Number.isFinite(lowestAnkiPosition) ? card.due - lowestAnkiPosition : 0),
                templateId,
                withScheduling: options.withScheduling,
            });

            plan.cards.push(mapped);
            statistics.cardsAdded += 1;

            const logEntries = mapRevlog(cardRevlog, mapped.id, noteId);

            plan.reviewLogEntries.push(...logEntries);
            statistics.reviewLogEntries += logEntries.length;
        }
    }

    plan.mediaNames = [...mediaNames].sort();

    return plan;
}
