/* How much of the deck's daily limits has been used, and on which study day. A count from an
earlier day reads as zero, so nothing has to reset it at rollover. Answering a card updates its
deck and every parent deck, because a parent's limit caps its subdecks combined. */
export type FlashcardDeckDailyCounts = {
    newCards: number;
    reviews: number;
    studyDayStart: Date;
};

export type FlashcardDeck = {
    createdAt: Date;
    /* Absent on decks saved before daily limits existed; read as null. */
    dailyCounts?: FlashcardDeckDailyCounts | null;
    deckConfigId: string;
    description: string;
    id: string;
    modifiedAt: Date;
    /* Hierarchy is written into the name with "::", as in Anki ("Korean::Grammar"). */
    name: string;
};

/* A preset shared by any number of decks — Anki's "deck options". Only the settings the
scheduler reads today are here; queue limits and ordering arrive with the review screen. */
export type FlashcardDeckConfig = {
    /* Probability of recall FSRS aims for when it picks an interval. Higher means more reviews. */
    desiredRetention: number;
    /* Anki's "Easy interval" analogue is absent on purpose: with FSRS, graduation intervals come
    from memory state, not fixed day counts. */
    fsrsParameters: number[];
    id: string;
    learningStepsMinutes: number[];
    maximumIntervalDays: number;
    name: string;
    newCardsPerDay: number;
    relearningStepsMinutes: number[];
    reviewsPerDay: number;
};
