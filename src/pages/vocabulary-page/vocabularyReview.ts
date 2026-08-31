import type { VocabWord, VocabWordRow } from "../../types/VocabWord";

/* The review cycle, in one place.

One rule drives everything: a word is due unless it was reviewed within the last two months.
lastReviewed is the only thing stored, and both the needsReview flag and the emptying of the
date column fall out of it — so nothing has to run on a schedule to keep the table honest.

Reviewing a word stamps the date, which clears the flag. Two months later the flag comes back
and the stamp is dropped, leaving the row looking exactly as it did before its first review.

If this file is edited, scripts/stripVocabularyToCore.mjs holds the same interval and has to
match — it is plain Node and cannot import from here. */

export const REVIEW_INTERVAL_MONTHS = 2;

/* When a review runs out. Month arithmetic rather than a fixed day count, so "two months" means
the same date two months on regardless of how long those months were. */
export function getReviewExpiryDate(lastReviewed: Date): Date {
    const expiryDate = new Date(lastReviewed);

    expiryDate.setMonth(expiryDate.getMonth() + REVIEW_INTERVAL_MONTHS);

    return expiryDate;
}

export function isReviewExpired(
    lastReviewed: Date | null,
    now: Date = new Date()
): boolean {
    if (lastReviewed === null) {
        return true;
    }

    return now.getTime() >= getReviewExpiryDate(lastReviewed).getTime();
}

/* The date as the table should show it. An expired stamp reads as no stamp, which is the whole
point of clearing it: a blank Last Reviewed means "due", with no date arithmetic to do by eye. */
export function getEffectiveLastReviewed(
    lastReviewed: Date | null,
    now: Date = new Date()
): Date | null {
    return isReviewExpired(lastReviewed, now) ? null : lastReviewed;
}

/* Stored word to table row. The expiry is applied to both fields at once, so what is sorted is
always what is shown. */
export function toVocabWordRow(
    word: VocabWord,
    now: Date = new Date()
): VocabWordRow {
    const effectiveLastReviewed = getEffectiveLastReviewed(word.lastReviewed, now);

    return {
        ...word,
        lastReviewed: effectiveLastReviewed,
        needsReview: effectiveLastReviewed === null,
    };
}

/* Strips the derived flag back off. Every write to Firestore goes through here, which is what
keeps needsReview out of storage — a stored copy would be wrong two months later and would then
disagree with the date sitting next to it. */
export function toVocabWord(row: VocabWordRow): VocabWord {
    return {
        id: row.id,
        korean: row.korean,
        english: row.english,
        lastReviewed: row.lastReviewed,
        lastModified: row.lastModified,
        nuance: row.nuance,
        extraNotes: row.extraNotes,
    };
}

/* Reviewing a word restamps it, always: clicking the button is the review. */
export function withReviewMarked(
    word: VocabWord,
    now: Date = new Date()
): VocabWord {
    return { ...word, lastReviewed: now };
}

export function withReviewCleared(word: VocabWord): VocabWord {
    return { ...word, lastReviewed: null };
}

/* The edit form's checkbox, which is a statement about state rather than an act of reviewing.
A word that is already current keeps its original date, so saving an unrelated edit cannot
quietly buy it another two months. */
export function withReviewCheckbox(
    word: VocabWord,
    isReviewed: boolean,
    now: Date = new Date()
): VocabWord {
    if (!isReviewed) {
        return withReviewCleared(word);
    }

    if (!isReviewExpired(word.lastReviewed, now)) {
        return word;
    }

    return withReviewMarked(word, now);
}

/* Words whose stamp has run out and so need the cleared date written back. Returned as a list
rather than applied here, because persisting it is the caller's decision. */
export function findExpiredReviewWords(
    words: VocabWord[],
    now: Date = new Date()
): VocabWord[] {
    return words.filter(
        (word) => word.lastReviewed !== null && isReviewExpired(word.lastReviewed, now)
    );
}
