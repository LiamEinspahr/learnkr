/* What a vocabulary word is, now that sentence generation lives in the engine and no longer
reads this table. Everything the generator needed — parts of speech, slot roles, tag sets,
pattern compatibility, usage profiles — is gone; the engine carries its own lexicon. */
export type VocabWord = {
    english: string;
    extraNotes: string;
    id: number;
    korean: string;
    lastModified: Date;
    /* The single source of truth for review state. Null means the word is due: either it has
    never been reviewed, or its two-month window ran out and the date was cleared. */
    lastReviewed: Date | null;
    nuance: string;
}

/* The table's view of a word: everything stored, plus needsReview.

needsReview is derived, never stored. Storing it would mean something had to flip the flag two
months after a review, and there is no server here to do that — a stored flag would simply go
stale until the word was next edited by hand. Reading it off lastReviewed makes the deadline
true the moment it passes. */
export type VocabWordRow = VocabWord & {
    needsReview: boolean;
}
