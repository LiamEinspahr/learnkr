import type { FlashcardCardState } from "./FlashcardCard";

/* Again / Hard / Good / Easy, numbered the way Anki and FSRS number them. */
export type FlashcardRating = 1 | 2 | 3 | 4;

export const RATING_LABELS: Record<FlashcardRating, string> = {
    1: "Again",
    2: "Hard",
    3: "Good",
    4: "Easy",
};

/* What generated an engine card's sentence at review time. Stored so Card Info can show exactly
what was asked, which is the only record of it — the next showing generates something else. */
export type FlashcardEngineReviewSnapshot = {
    activeVariants: Record<string, string>;
    english: string;
    korean: string;
    patternId: string;
};

/* One answer, append-only. The review log is the history FSRS parameters are trained from, so
it records the state before the answer and what the answer produced, not just the rating. */
export type FlashcardReviewLogEntry = {
    cardId: string;
    difficultyAfter: number | null;
    /* Days since the previous review, measured in study days. */
    elapsedDays: number;
    engineSnapshot: FlashcardEngineReviewSnapshot | null;
    id: string;
    /* "manual" covers entries that change scheduling without an answer: migration seeding,
    forgetting a card, setting a due date. */
    kind: "learn" | "review" | "relearn" | "manual";
    noteId: string;
    rating: FlashcardRating | null;
    reviewedAt: Date;
    scheduledDays: number;
    /* Same-day delay for learning answers, in seconds. Zero for day-scale scheduling. */
    scheduledSeconds: number;
    stabilityAfter: number | null;
    stateAfter: FlashcardCardState;
    stateBefore: FlashcardCardState;
    timeTakenMs: number;
};
