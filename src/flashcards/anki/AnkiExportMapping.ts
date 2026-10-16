import { getDeckWithAncestors, getDeckWithDescendants } from "../cycle/queue/DeckTree";
import { DEFAULT_ROLLOVER_HOUR } from "../cycle/scheduling/StudyDay";
import { stripHtml } from "../cycle/template/TemplateRenderer";
import { DEFAULT_DECK_CONFIG_ID, DEFAULT_DECK_ID } from "../defaults/BuiltInFlashcardDefaults";
import type { FlashcardCard } from "../structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../structure/FlashcardDeck";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardNotetype } from "../structure/FlashcardNotetype";
import { isNotetypeExportable } from "../structure/FlashcardNotetype";
import { usesQuizFilters } from "../cycle/quiz/QuizFields";
import type { FlashcardReviewLogEntry } from "../structure/FlashcardReviewLogEntry";
import { extractMediaReferences } from "./AnkiMediaReferences";

/* LearnKR documents → rows of an Anki schema-18 collection. Pure; AnkiPackageWriter turns the rows
into SQLite and a zip.

Anki needs integer ids. Anything that came from Anki gets its original id back ("anki-123" → 123),
numeric ids (vocabulary words are creation timestamps) are used as they are, and anything else gets
a stable 52-bit number derived from its id — so exporting twice produces the same ids, and real
Anki recognises the second import as an update rather than a copy. LearnKR's Default deck and
preset are Anki's id 1. Engine notetypes are left out entirely. */

export type AnkiExportOptions = {
    /* null exports every deck. */
    deckId: string | null;
    withMedia: boolean;
    withScheduling: boolean;
};

export type AnkiExportNotetype = {
    css: string;
    fields: Array<{ configId: string | null; description: string; name: string; ord: number }>;
    id: number;
    isCloze: boolean;
    name: string;
    sortFieldIndex: number;
    templates: Array<{ answerFormat: string; configId: string | null; name: string; ord: number; questionFormat: string }>;
};

export type AnkiExportDeck = { configId: number; description: string; id: number; name: string };

export type AnkiExportDeckConfig = {
    desiredRetention: number;
    fsrsParameters: number[];
    id: number;
    learnSteps: number[];
    maximumInterval: number;
    name: string;
    newPerDay: number;
    relearnSteps: number[];
    reviewsPerDay: number;
};

export type AnkiExportNote = {
    /* The first field with HTML stripped; the writer hashes it into Anki's csum. */
    checksumSource: string;
    flds: string;
    guid: string;
    id: number;
    mid: number;
    mod: number;
    sfld: string;
    tags: string;
};

export type AnkiExportCard = {
    data: string; did: number; due: number; factor: number; flags: number; id: number; ivl: number; lapses: number;
    left: number; mod: number; nid: number; ord: number; queue: number; reps: number; type: number;
};

export type AnkiExportRevlog = { cid: number; ease: number; factor: number; id: number; ivl: number; lastIvl: number; time: number; type: number };

export type AnkiExport = {
    cards: AnkiExportCard[];
    creationSeconds: number;
    deckConfigs: AnkiExportDeckConfig[];
    decks: AnkiExportDeck[];
    mediaNames: string[];
    notes: AnkiExportNote[];
    notetypes: AnkiExportNotetype[];
    revlog: AnkiExportRevlog[];
    skippedEngineNotes: number;
    /* Multiple-choice, select-all and fill-in-the-blanks cards, which Anki cannot draw. */
    skippedQuizCards: number;
};

function fnv1a32(text: string, seed: number): number {
    let hash = seed >>> 0;

    for (let index = 0; index < text.length; index += 1) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619) >>> 0;
    }

    return hash >>> 0;
}

/* A stable 52-bit id from two FNV-1a passes, kept within [10^12, 4·10^12) — the range real Anki ids
(millisecond timestamps) live in, and far above small ids like Default's 1. */
function hashToId(text: string): number {
    const value = fnv1a32(text, 2166136261) * 1_048_576 + (fnv1a32(text, 0x9e3779b9) & 0xfffff);

    return 1_000_000_000_000 + (value % 3_000_000_000_000);
}

export function toAnkiId(id: string): number {
    const anki = /^anki-(-?\d+)$/.exec(id);

    if (anki) {
        return Number(anki[1]);
    }

    if (/^\d{1,15}$/.test(id)) {
        return Number(id);
    }

    return hashToId(id);
}

function deckIdToAnki(id: string): number {
    return id === DEFAULT_DECK_ID ? 1 : toAnkiId(id);
}

/* Presets never take Anki's id 1. Every Anki collection already has a Default preset with that id,
and on import Anki keeps its own — so a preset exported as 1 would be silently dropped, and the
user's desktop Default would be the one applied. A stable id of its own makes Anki add it as a new
preset (when "import deck presets" is chosen) and point the decks at it. */
function deckConfigIdToAnki(id: string): number {
    return toAnkiId(`preset:${id}`);
}

/* A field or template id that came from Anki carries its original int64 config id. */
function configIdFromLearnKr(id: string): string | null {
    const match = /^anki-(-?\d+)$/.exec(id);

    return match ? match[1] : null;
}

const BASE91 = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-./:;<=>?@[]^_`{|}~";

/* Notes made in LearnKR need a guid for Anki; deriving it from the note id keeps it stable. */
export function deriveGuid(noteId: string): string {
    let value = BigInt(hashToId(`guid:${noteId}`)) * 4096n + BigInt(hashToId(`guid2:${noteId}`) % 4096);
    let output = "";

    while (value > 0n) {
        output = BASE91[Number(value % 91n)] + output;
        value /= 91n;
    }

    return output;
}

function dayNumber(creationSeconds: number, date: Date): number {
    const created = new Date(creationSeconds * 1000);
    const createdUtc = Date.UTC(created.getFullYear(), created.getMonth(), created.getDate());
    const shifted = new Date(date.getTime() - DEFAULT_ROLLOVER_HOUR * 3_600_000);
    const dueUtc = Date.UTC(shifted.getFullYear(), shifted.getMonth(), shifted.getDate());

    return Math.round((dueUtc - createdUtc) / 86_400_000);
}

function cardOrdinal(notetype: FlashcardNotetype, card: FlashcardCard): number {
    if (notetype.kind === "cloze") {
        return Math.max(0, (Number(card.templateId.replace(/^c/, "")) || 1) - 1);
    }

    return Math.max(0, notetype.templates.findIndex((template) => template.id === card.templateId));
}

const SECONDS_PER_DAY = 86_400;

function mapCard(card: FlashcardCard, notetype: FlashcardNotetype, deckId: number, noteId: number, creationSeconds: number, withScheduling: boolean): AnkiExportCard {
    const base: AnkiExportCard = {
        data: "", did: deckId, due: card.position, factor: 0, flags: card.flag & 7, id: toAnkiId(`card:${card.id}`), ivl: 0, lapses: 0,
        left: 0, mod: Math.floor(card.modifiedAt.getTime() / 1000), nid: noteId, ord: cardOrdinal(notetype, card), queue: card.isSuspended ? -1 : 0, reps: 0, type: 0,
    };

    if (!withScheduling || card.state === "new" || card.due === null) {
        return base;
    }

    const memory = card.stability !== null && card.difficulty !== null
        ? JSON.stringify({
            d: Math.round(card.difficulty * 1000) / 1000,
            s: Math.round(card.stability * 10000) / 10000,
            ...(card.lastReviewedAt ? { lrt: Math.floor(card.lastReviewedAt.getTime() / 1000) } : {}),
        })
        : "";
    const dueSeconds = Math.floor(card.due.getTime() / 1000);
    const isStepped = card.state === "learning" || card.state === "relearning";
    /* A learning step due within a day is an exact time (queue 1); a day-length step is a day
    number (queue 3), mirroring how Anki itself stores them. */
    const isIntraday = isStepped && card.lastReviewedAt !== null && card.due.getTime() - card.lastReviewedAt.getTime() < SECONDS_PER_DAY * 1000;
    const queue = card.isSuspended ? -1 : card.state === "review" ? 2 : isIntraday ? 1 : 3;

    return {
        ...base,
        data: memory,
        due: queue === 1 || (card.isSuspended && isIntraday) ? dueSeconds : dayNumber(creationSeconds, card.due),
        factor: card.state === "review" || card.state === "relearning" ? 2500 : 0,
        ivl: card.intervalDays,
        lapses: card.lapses,
        left: isStepped ? card.remainingSteps : 0,
        queue,
        reps: card.reps,
        type: card.state === "learning" ? 1 : card.state === "review" ? 2 : 3,
    };
}

/* Anki requires notetype and deck names to be unique ignoring case (its unicase collation). After
an import, LearnKR can hold its own "Basic" next to Anki's "Basic", so later duplicates get a
numbered suffix in the export only. */
function makeNamesUnique<T extends { name: string }>(items: T[]): T[] {
    const used = new Set<string>();

    return items.map((item) => {
        let name = item.name;
        let counter = 2;

        while (used.has(name.toLowerCase())) {
            name = `${item.name} (${counter})`;
            counter += 1;
        }

        used.add(name.toLowerCase());

        return name === item.name ? item : { ...item, name };
    });
}

function revlogType(kind: FlashcardReviewLogEntry["kind"]): number {
    return kind === "learn" ? 0 : kind === "review" ? 1 : kind === "relearn" ? 2 : 4;
}

export function buildAnkiExport(
    collection: {
        cards: FlashcardCard[];
        deckConfigs: FlashcardDeckConfig[];
        decks: FlashcardDeck[];
        notes: FlashcardNote[];
        notetypes: FlashcardNotetype[];
        reviewLog: FlashcardReviewLogEntry[];
    },
    options: AnkiExportOptions,
    now: Date = new Date()
): AnkiExport {
    const rootDeck = options.deckId ? collection.decks.find((deck) => deck.id === options.deckId) ?? null : null;
    const scopeDecks = rootDeck ? getDeckWithDescendants(collection.decks, rootDeck) : collection.decks;
    const scopeDeckIds = new Set(scopeDecks.map((deck) => deck.id));
    const notetypesById = new Map(collection.notetypes.map((notetype) => [notetype.id, notetype]));
    const notesById = new Map(collection.notes.map((note) => [note.id, note]));
    const cards = collection.cards.filter((card) => scopeDeckIds.has(card.deckId));
    let skippedEngineNotes = 0;
    let skippedQuizCards = 0;
    const quizNotetypeIds = new Set(collection.notetypes.filter((notetype) => usesQuizFilters(notetype)).map((notetype) => notetype.id));

    const exportedCards = cards.filter((card) => {
        const notetype = notetypesById.get(card.notetypeId);

        return notetype !== undefined && notesById.has(card.noteId) && isNotetypeExportable(notetype) && !quizNotetypeIds.has(notetype.id);
    });
    const noteIds = new Set(exportedCards.map((card) => card.noteId));

    for (const card of cards) {
        const notetype = notetypesById.get(card.notetypeId);

        if (notetype && !isNotetypeExportable(notetype)) {
            skippedEngineNotes += 1;
        } else if (notetype && quizNotetypeIds.has(notetype.id)) {
            skippedQuizCards += 1;
        }
    }

    /* Day numbers count from a creation date at or before every date being exported. */
    let earliest = now.getTime();

    for (const id of noteIds) {
        earliest = Math.min(earliest, notesById.get(id)!.createdAt.getTime());
    }

    for (const card of exportedCards) {
        if (card.due !== null) {
            earliest = Math.min(earliest, card.due.getTime());
        }
    }

    const earliestDate = new Date(earliest);
    const creationSeconds = Math.floor(
        new Date(earliestDate.getFullYear(), earliestDate.getMonth(), earliestDate.getDate(), DEFAULT_ROLLOVER_HOUR).getTime() / 1000
    );

    /* Every deck in scope, empty ones included (the deck tree is part of the collection), plus the
parents of the deck asked for so its full name path exists. */
    const deckIds = new Set<string>(scopeDecks.map((deck) => deck.id));

    if (rootDeck) {
        getDeckWithAncestors(collection.decks, rootDeck).forEach((ancestor) => deckIds.add(ancestor.id));
    }

    const decks = collection.decks.filter((deck) => deckIds.has(deck.id));
    const configIds = new Set<string>([DEFAULT_DECK_CONFIG_ID]);

    if (options.withScheduling) {
        decks.forEach((deck) => configIds.add(deck.deckConfigId));
    }

    const exportNotetypes = [...new Set(exportedCards.map((card) => card.notetypeId))].map((id) => notetypesById.get(id)!);
    const mediaNames = new Set<string>();
    const notes: AnkiExportNote[] = [];

    for (const noteId of noteIds) {
        const note = notesById.get(noteId)!;
        const notetype = notetypesById.get(note.notetypeId)!;
        const values = notetype.fields.map((field) => note.fields[field.id] ?? "");
        const sortIndex = Math.max(0, notetype.fields.findIndex((field) => field.id === notetype.sortFieldId));

        values.forEach((value) => extractMediaReferences(value).forEach((name) => mediaNames.add(name)));
        notes.push({
            checksumSource: stripHtml(values[0] ?? "").trim(),
            flds: values.join("\x1f"),
            guid: note.guid ?? deriveGuid(note.id),
            id: toAnkiId(note.id),
            mid: toAnkiId(notetype.id),
            mod: Math.floor(note.modifiedAt.getTime() / 1000),
            sfld: stripHtml(values[sortIndex] ?? "").trim(),
            tags: note.tags.length ? ` ${note.tags.join(" ")} ` : "",
        });
    }

    for (const notetype of exportNotetypes) {
        notetype.templates.forEach((template) =>
            extractMediaReferences(template.questionFormat + template.answerFormat).forEach((name) => mediaNames.add(name))
        );
    }

    const exportedCardRows = exportedCards.map((card) =>
        mapCard(card, notetypesById.get(card.notetypeId)!, deckIdToAnki(card.deckId), toAnkiId(card.noteId), creationSeconds, options.withScheduling)
    );
    const ankiCardIdByLearnKrId = new Map(exportedCards.map((card, index) => [card.id, exportedCardRows[index].id]));
    const revlog: AnkiExportRevlog[] = [];

    if (options.withScheduling) {
        const usedIds = new Set<number>();
        const previousIntervalByCard = new Map<string, number>();
        const entries = collection.reviewLog
            .filter((entry) => ankiCardIdByLearnKrId.has(entry.cardId))
            .sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());

        for (const entry of entries) {
            let id = entry.reviewedAt.getTime();

            while (usedIds.has(id)) {
                id += 1;
            }

            usedIds.add(id);

            const ivl = entry.scheduledDays > 0 ? entry.scheduledDays : -entry.scheduledSeconds;

            revlog.push({
                cid: ankiCardIdByLearnKrId.get(entry.cardId)!,
                ease: entry.rating ?? 0,
                factor: entry.difficultyAfter !== null ? Math.round(((entry.difficultyAfter - 1) / 9) * 1000) + 100 : 0,
                id,
                ivl,
                lastIvl: previousIntervalByCard.get(entry.cardId) ?? 0,
                time: entry.timeTakenMs,
                type: revlogType(entry.kind),
            });
            previousIntervalByCard.set(entry.cardId, ivl);
        }
    }

    return {
        cards: exportedCardRows,
        creationSeconds,
        deckConfigs: collection.deckConfigs
            .filter((config) => configIds.has(config.id))
            .map((config) => ({
                desiredRetention: config.desiredRetention,
                fsrsParameters: config.fsrsParameters,
                id: deckConfigIdToAnki(config.id),
                learnSteps: config.learningStepsMinutes,
                maximumInterval: config.maximumIntervalDays,
                name: config.name,
                newPerDay: config.newCardsPerDay,
                relearnSteps: config.relearningStepsMinutes,
                reviewsPerDay: config.reviewsPerDay,
            })),
        decks: makeNamesUnique(decks.map((deck) => ({
            configId: options.withScheduling ? deckConfigIdToAnki(deck.deckConfigId) : 1,
            description: deck.description,
            id: deckIdToAnki(deck.id),
            name: deck.name,
        }))),
        mediaNames: options.withMedia ? [...mediaNames].sort() : [],
        notes,
        notetypes: makeNamesUnique(exportNotetypes.map((notetype) => ({
            css: notetype.css,
            fields: notetype.fields.map((field, ord) => ({ configId: configIdFromLearnKr(field.id), description: field.description, name: field.name, ord })),
            id: toAnkiId(notetype.id),
            isCloze: notetype.kind === "cloze",
            name: notetype.name,
            sortFieldIndex: Math.max(0, notetype.fields.findIndex((field) => field.id === notetype.sortFieldId)),
            templates: notetype.templates.map((template, ord) => ({
                answerFormat: template.answerFormat,
                configId: configIdFromLearnKr(template.id),
                name: template.name,
                ord,
                questionFormat: template.questionFormat,
            })),
        }))),
        revlog,
        skippedEngineNotes,
        skippedQuizCards,
    };
}
