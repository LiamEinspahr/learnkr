/* Where a card is in its life. These are Anki's four card types: a new card has never been
answered; learning and relearning step through short same-day delays; review cards are spaced
in whole days by the scheduler. */
export type FlashcardCardState = "new" | "learning" | "review" | "relearning";

/* The scheduling record. Everything the scheduler needs is on the card itself — the notetype
and note are only needed to render it.

Dates rather than Anki's day numbers: Firestore stores timestamps natively, a Date is readable in
the console, and study-day arithmetic lives in one module (StudyDay.ts) instead of being implied
by an integer's epoch. */
export type FlashcardCard = {
    /* Only set when a user buries a card, until the next study day starts. */
    buriedUntil: Date | null;
    createdAt: Date;
    deckId: string;
    /* FSRS difficulty, 1 (easy) to 10 (hard). Null until the first answer. */
    difficulty: number | null;
    /* When the card should next be shown. Null for new cards, which are ordered by position
    instead. Learning cards carry an exact time; review cards carry the start of a study day. */
    due: Date | null;
    flag: number;
    id: string;
    /* The interval the last answer scheduled, in days. Zero while learning. For relearning
    cards it is the interval the card will return to once relearning finishes. */
    intervalDays: number;
    isSuspended: boolean;
    lapses: number;
    lastReviewedAt: Date | null;
    modifiedAt: Date;
    noteId: string;
    notetypeId: string;
    /* New-card order. Lower is introduced first. */
    position: number;
    /* Learning/relearning steps still to go before the card graduates. */
    remainingSteps: number;
    reps: number;
    /* FSRS stability in days: how long until recall probability falls to 90%. */
    stability: number | null;
    state: FlashcardCardState;
    templateId: string;
};

/* Deterministic, so generating cards for the same note twice can never produce duplicates —
the second write lands on the first. */
export function buildCardId(noteId: string, templateId: string): string {
    return `${noteId}-${templateId}`;
}

export function createNewCard(input: {
    deckId: string;
    noteId: string;
    notetypeId: string;
    now: Date;
    position: number;
    templateId: string;
}): FlashcardCard {
    return {
        buriedUntil: null,
        createdAt: input.now,
        deckId: input.deckId,
        difficulty: null,
        due: null,
        flag: 0,
        id: buildCardId(input.noteId, input.templateId),
        intervalDays: 0,
        isSuspended: false,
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
}

export function hasMemoryState(card: FlashcardCard): boolean {
    return card.stability !== null && card.difficulty !== null;
}
