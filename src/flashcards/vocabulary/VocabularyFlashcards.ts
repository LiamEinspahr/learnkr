import type { VocabWord, VocabWordRow } from "../../types/VocabWord";
import { getMemoryStateForInterval, normalizeFsrsParameters } from "../cycle/fsrs/Fsrs";
import { doesCardNeedReview } from "../cycle/scheduling/CardStatus";
import { getStudyDayStart, getStudyDaysBetween } from "../cycle/scheduling/StudyDay";
import {
    VOCABULARY_DECK_ID,
    VOCABULARY_FIELD_IDS,
    VOCABULARY_NOTETYPE_ID,
    VOCABULARY_RECOGNITION_TEMPLATE_ID,
} from "../defaults/BuiltInFlashcardDefaults";
import { buildCardId, createNewCard } from "../structure/FlashcardCard";
import type { FlashcardCard } from "../structure/FlashcardCard";
import type { FlashcardDeckConfig } from "../structure/FlashcardDeck";
import type { FlashcardNote } from "../structure/FlashcardNote";
import type { FlashcardReviewLogEntry } from "../structure/FlashcardReviewLogEntry";

/* The vocabulary table, re-founded on flashcards. A word is now a note of the built-in
vocabulary notetype, and "needs review" is read off its card's FSRS schedule instead of a fixed
two-month stamp. */

export type VocabularyEntryValues = {
    english: string;
    extraNotes: string;
    korean: string;
    nuance: string;
};

export function buildVocabularyNote(
    id: string,
    values: VocabularyEntryValues,
    createdAt: Date,
    modifiedAt: Date
): FlashcardNote {
    return {
        createdAt,
        engineInstructions: null,
        fields: {
            [VOCABULARY_FIELD_IDS.english]: values.english,
            [VOCABULARY_FIELD_IDS.extraNotes]: values.extraNotes,
            [VOCABULARY_FIELD_IDS.korean]: values.korean,
            [VOCABULARY_FIELD_IDS.nuance]: values.nuance,
        },
        id,
        modifiedAt,
        notetypeId: VOCABULARY_NOTETYPE_ID,
        tags: [],
    };
}

export function getVocabularyValues(note: FlashcardNote): VocabularyEntryValues {
    return {
        english: note.fields[VOCABULARY_FIELD_IDS.english] ?? "",
        extraNotes: note.fields[VOCABULARY_FIELD_IDS.extraNotes] ?? "",
        korean: note.fields[VOCABULARY_FIELD_IDS.korean] ?? "",
        nuance: note.fields[VOCABULARY_FIELD_IDS.nuance] ?? "",
    };
}

export function getVocabularyCardId(noteId: string): string {
    return buildCardId(noteId, VOCABULARY_RECOGNITION_TEMPLATE_ID);
}

/* Note plus card to table row. A note whose card is missing (it should not happen, but a failed
partial write could cause it) still shows, as a word that needs review. */
export function toVocabularyRow(note: FlashcardNote, card: FlashcardCard | null, now: Date): VocabWordRow {
    const values = getVocabularyValues(note);

    return {
        cardState: card?.state ?? "new",
        due: card?.due ?? null,
        english: values.english,
        extraNotes: values.extraNotes,
        id: note.id,
        korean: values.korean,
        lastModified: note.modifiedAt,
        lastReviewed: card?.lastReviewedAt ?? null,
        needsReview: card === null ? true : doesCardNeedReview(card, now),
        nuance: values.nuance,
    };
}

/* ---------------- one-time migration from vocabularyWords ---------------- */

/* The old rule, kept here only to read old data: a stamp was good for two calendar months. */
const LEGACY_REVIEW_INTERVAL_MONTHS = 2;

export function getLegacyReviewExpiryDate(lastReviewed: Date): Date {
    const expiry = new Date(lastReviewed);

    expiry.setMonth(expiry.getMonth() + LEGACY_REVIEW_INTERVAL_MONTHS);

    return expiry;
}

export type LegacyVocabularyMigration = {
    cards: FlashcardCard[];
    notes: FlashcardNote[];
    reviewLogEntries: FlashcardReviewLogEntry[];
};

/* Converts old vocabulary words into notes and cards. Pure and deterministic: the note id is the
old word id, so running it twice writes the same documents rather than duplicating words, and the
old collection is left untouched as a backup.

A word reviewed within its two-month window becomes a review card that keeps that promise: due
when the old stamp would have expired, with an FSRS memory state seeded so that interval is what
the model expects (at 90% retention a card's stability is its interval). Every other word —
never reviewed, or lapsed — becomes a new card, which is what "needs review" meant before.

The seeding is recorded as a "manual" review log entry, so the history says honestly where the
first schedule came from rather than pretending an answer happened. */
export function buildLegacyVocabularyMigration(
    words: VocabWord[],
    deckConfig: FlashcardDeckConfig,
    now: Date,
    rolloverHour: number
): LegacyVocabularyMigration {
    const parameters = normalizeFsrsParameters(deckConfig.fsrsParameters);
    const result: LegacyVocabularyMigration = { cards: [], notes: [], reviewLogEntries: [] };
    /* Old ids are creation timestamps, so sorting by them introduces words in the order they
    were added. */
    const ordered = [...words].sort((a, b) => a.id - b.id);

    ordered.forEach((word, index) => {
        const noteId = String(word.id);
        const createdAt = new Date(word.id);
        const note = buildVocabularyNote(
            noteId,
            { english: word.english, extraNotes: word.extraNotes, korean: word.korean, nuance: word.nuance },
            Number.isNaN(createdAt.getTime()) ? now : createdAt,
            word.lastModified
        );
        const card = createNewCard({
            deckId: VOCABULARY_DECK_ID,
            noteId,
            notetypeId: VOCABULARY_NOTETYPE_ID,
            now,
            position: index + 1,
            templateId: VOCABULARY_RECOGNITION_TEMPLATE_ID,
        });

        result.notes.push(note);

        if (word.lastReviewed === null) {
            result.cards.push(card);
            return;
        }

        const expiry = getLegacyReviewExpiryDate(word.lastReviewed);

        if (expiry.getTime() <= now.getTime()) {
            result.cards.push(card);
            return;
        }

        const intervalDays = Math.max(1, getStudyDaysBetween(word.lastReviewed, expiry, rolloverHour));
        const memory = getMemoryStateForInterval(parameters, intervalDays, deckConfig.desiredRetention);
        const seeded: FlashcardCard = {
            ...card,
            difficulty: memory.difficulty,
            due: getStudyDayStart(expiry, rolloverHour),
            intervalDays,
            lastReviewedAt: word.lastReviewed,
            reps: 1,
            stability: memory.stability,
            state: "review",
        };

        result.cards.push(seeded);
        result.reviewLogEntries.push({
            cardId: seeded.id,
            difficultyAfter: memory.difficulty,
            elapsedDays: 0,
            engineSnapshot: null,
            id: `${word.lastReviewed.getTime()}-${seeded.id}`,
            kind: "manual",
            noteId,
            rating: null,
            reviewedAt: word.lastReviewed,
            scheduledDays: intervalDays,
            scheduledSeconds: 0,
            stabilityAfter: memory.stability,
            stateAfter: "review",
            stateBefore: "new",
            timeTakenMs: 0,
        });
    });

    return result;
}
