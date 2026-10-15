import type { FlashcardCardState } from "../../structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../../structure/FlashcardDeck";
import { getDeckWithAncestors } from "./DeckTree";

export type DeckLimits = {
    newRemaining: number;
    reviewRemaining: number;
};

/* Counts from an earlier study day are stale and read as zero. */
export function getStudiedToday(deck: FlashcardDeck, studyDayStart: Date): { newCards: number; reviews: number } {
    const counts = deck.dailyCounts ?? null;

    if (counts === null || counts.studyDayStart.getTime() !== studyDayStart.getTime()) {
        return { newCards: 0, reviews: 0 };
    }

    return { newCards: counts.newCards, reviews: counts.reviews };
}

export function getRemainingLimits(
    deck: FlashcardDeck,
    deckConfig: FlashcardDeckConfig,
    studyDayStart: Date
): DeckLimits {
    const studied = getStudiedToday(deck, studyDayStart);

    return {
        newRemaining: Math.max(0, deckConfig.newCardsPerDay - studied.newCards),
        reviewRemaining: Math.max(0, deckConfig.reviewsPerDay - studied.reviews),
    };
}

/* What an answer uses up. Anki's rule: a new card's first answer counts against the new limit,
a review card's answer against the review limit, and learning steps against neither — they are
the continuation of something already counted. */
export function getLimitUsage(stateBefore: FlashcardCardState): "new" | "review" | null {
    if (stateBefore === "new") {
        return "new";
    }

    if (stateBefore === "review") {
        return "review";
    }

    return null;
}

/* The decks whose counters change, with their new values: the card's deck and every ancestor.
Returns an empty list when the answer counts against nothing. */
export function recordAnswerInDecks(
    decks: FlashcardDeck[],
    deck: FlashcardDeck,
    stateBefore: FlashcardCardState,
    studyDayStart: Date
): FlashcardDeck[] {
    const usage = getLimitUsage(stateBefore);

    if (usage === null) {
        return [];
    }

    return getDeckWithAncestors(decks, deck).map((target) => {
        const studied = getStudiedToday(target, studyDayStart);

        return {
            ...target,
            dailyCounts: {
                newCards: studied.newCards + (usage === "new" ? 1 : 0),
                reviews: studied.reviews + (usage === "review" ? 1 : 0),
                studyDayStart,
            },
        };
    });
}
