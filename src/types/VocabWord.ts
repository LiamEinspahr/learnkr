import type { FlashcardCardState } from "../flashcards/structure/FlashcardCard";

/* The shape vocabulary words were stored in before they became flashcards
(users/{uid}/vocabularyWords). Nothing writes this any more; it is read once, by the migration on
the vocabulary page, and the old collection is kept as a backup. */
export type VocabWord = {
    english: string;
    extraNotes: string;
    id: number;
    korean: string;
    lastModified: Date;
    /* Under the old rule, null meant due: never reviewed, or a two-month window that ran out. */
    lastReviewed: Date | null;
    nuance: string;
}

/* One row of the vocabulary table: a vocabulary note's fields plus a summary of its card.

Every scheduling column is derived from the card on the way in and never written back, for the
reason needsReview was always derived — a stored copy would go stale the moment its due date
passed, and there is no server to flip it. */
export type VocabWordRow = {
    cardState: FlashcardCardState;
    due: Date | null;
    english: string;
    extraNotes: string;
    /* The note id. */
    id: string;
    korean: string;
    lastModified: Date;
    lastReviewed: Date | null;
    needsReview: boolean;
    nuance: string;
}
