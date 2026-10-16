import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../../structure/FlashcardDeck";
import { getSeededFraction } from "../../../lib/seededRandom";
import { getCardStudyStatus } from "../scheduling/CardStatus";
import { DEFAULT_ROLLOVER_HOUR, getStudyDayStart } from "../scheduling/StudyDay";
import { getRemainingLimits } from "./DailyLimits";
import type { DeckLimits } from "./DailyLimits";
import { getDeckPath, getDeckWithAncestors, getDeckWithDescendants } from "./DeckTree";

/* Which cards to study, in what order — Anki's v3 queue, reduced to what LearnKR needs.

- Learning and relearning cards are never limited: they are already in progress. They are shown
  the moment they are due, and early (up to the learn-ahead window) when nothing else is left.
- Review and new cards are capped by each deck's daily limits. A parent deck's limit caps its
  subdecks combined, but only from the deck being studied down: limits of decks above it do not
  apply, which is Anki's default.
- New cards are spread evenly through the reviews rather than front- or back-loaded.

Rebuilt after every answer. At LearnKR's size that costs microseconds, and it means the queue can
never drift from the cards it was built from. */

export const DEFAULT_LEARN_AHEAD_SECONDS = 20 * 60;

export type StudyQueueCounts = {
    learning: number;
    new: number;
    review: number;
};

export type StudyQueue = {
    counts: StudyQueueCounts;
    /* Learning cards due before the next rollover, soonest first. */
    learning: FlashcardCard[];
    /* Reviews with new cards interspersed — the main line of study. */
    main: FlashcardCard[];
    /* Cards held back because the engine cannot serve them (engine cards only). */
    unavailableCount: number;
};

export type StudyQueueInput = {
    cards: FlashcardCard[];
    deckConfigs: FlashcardDeckConfig[];
    decks: FlashcardDeck[];
    /* Engine cards the engine cannot currently serve; null means every card is servable. */
    isCardAvailable?: ((card: FlashcardCard) => boolean) | null;
    now: Date;
    rolloverHour?: number;
    rootDeckId: string;
};

function findDeckConfig(deckConfigs: FlashcardDeckConfig[], deck: FlashcardDeck): FlashcardDeckConfig | null {
    return deckConfigs.find((config) => config.id === deck.deckConfigId) ?? deckConfigs.find((config) => config.id === "default") ?? null;
}

/* Spreads `inserted` evenly through `base`: with 10 reviews and 2 new cards, a new card lands
after roughly every fourth review. */
export function intersperse<T>(base: T[], inserted: T[]): T[] {
    if (inserted.length === 0) {
        return base;
    }

    if (base.length === 0) {
        return inserted;
    }

    const result: T[] = [];
    const ratio = (base.length + 1) / (inserted.length + 1);
    let insertedIndex = 0;

    base.forEach((item, index) => {
        while (insertedIndex < inserted.length && (insertedIndex + 1) * ratio <= index + 1) {
            result.push(inserted[insertedIndex]);
            insertedIndex += 1;
        }

        result.push(item);
    });

    return result.concat(inserted.slice(insertedIndex));
}

export function buildStudyQueue(input: StudyQueueInput): StudyQueue {
    const rolloverHour = input.rolloverHour ?? DEFAULT_ROLLOVER_HOUR;
    const root = input.decks.find((deck) => deck.id === input.rootDeckId);
    const empty: StudyQueue = { counts: { learning: 0, new: 0, review: 0 }, learning: [], main: [], unavailableCount: 0 };

    if (!root) {
        return empty;
    }

    const studyDayStart = getStudyDayStart(input.now, rolloverHour);
    const nextDayStart = new Date(studyDayStart);

    nextDayStart.setDate(nextDayStart.getDate() + 1);

    const subtree = getDeckWithDescendants(input.decks, root);
    const subtreeIds = new Set(subtree.map((deck) => deck.id));
    const decksById = new Map(subtree.map((deck) => [deck.id, deck]));

    /* One mutable allowance per deck in the subtree; a card spends from its own deck and every
    ancestor up to (and including) the deck being studied. */
    const allowances = new Map<string, DeckLimits>();

    for (const deck of subtree) {
        const config = findDeckConfig(input.deckConfigs, deck);

        allowances.set(deck.id, config ? getRemainingLimits(deck, config, studyDayStart) : { newRemaining: 0, reviewRemaining: 0 });
    }

    const rootDepth = getDeckPath(root).length;
    const chainFor = (deckId: string): DeckLimits[] => {
        const deck = decksById.get(deckId);

        if (!deck) {
            return [];
        }

        return getDeckWithAncestors(subtree, deck)
            .filter((candidate) => getDeckPath(candidate).length >= rootDepth)
            .map((candidate) => allowances.get(candidate.id)!)
            .filter(Boolean);
    };
    const spend = (deckId: string, key: keyof DeckLimits): boolean => {
        const chain = chainFor(deckId);

        if (chain.length === 0 || chain.some((limits) => limits[key] <= 0)) {
            return false;
        }

        chain.forEach((limits) => { limits[key] -= 1; });

        return true;
    };

    const learning: FlashcardCard[] = [];
    const reviewCandidates: FlashcardCard[] = [];
    const newCandidates: FlashcardCard[] = [];
    let unavailableCount = 0;

    for (const card of input.cards) {
        if (!subtreeIds.has(card.deckId)) {
            continue;
        }

        const isAvailable = input.isCardAvailable ? input.isCardAvailable(card) : true;
        const status = getCardStudyStatus(card, input.now, isAvailable ? null : { status: "engineDisabled" });

        if (status === "suspended" || status === "buried") {
            continue;
        }

        if (status === "engineUnavailable") {
            const wouldBeDue = card.state === "new" || (card.due !== null && card.due.getTime() < nextDayStart.getTime());

            unavailableCount += wouldBeDue ? 1 : 0;
            continue;
        }

        if (card.state === "learning" || card.state === "relearning") {
            if (card.due !== null && card.due.getTime() < nextDayStart.getTime()) {
                learning.push(card);
            }

            continue;
        }

        if (card.state === "new") {
            newCandidates.push(card);
            continue;
        }

        if (status === "due") {
            reviewCandidates.push(card);
        }
    }

    /* Reviews: most overdue first; ties broken by a per-day stable shuffle so the same cards do
    not always come in the same order, yet the order does not reshuffle after every answer. */
    const daySeed = String(studyDayStart.getTime());

    reviewCandidates.sort((a, b) =>
        a.due!.getTime() - b.due!.getTime() ||
        getSeededFraction(`${daySeed}:${a.id}`) - getSeededFraction(`${daySeed}:${b.id}`)
    );

    /* New cards: deck by deck in name order, then by position (the order words were added). */
    const deckOrder = new Map([...subtree].sort((a, b) => a.name.localeCompare(b.name)).map((deck, index) => [deck.id, index]));

    newCandidates.sort((a, b) =>
        (deckOrder.get(a.deckId) ?? 0) - (deckOrder.get(b.deckId) ?? 0) ||
        a.position - b.position ||
        a.templateId.localeCompare(b.templateId)
    );

    const reviews = reviewCandidates.filter((card) => spend(card.deckId, "reviewRemaining"));
    const newCards = newCandidates.filter((card) => spend(card.deckId, "newRemaining"));

    learning.sort((a, b) => a.due!.getTime() - b.due!.getTime());

    return {
        counts: { learning: learning.length, new: newCards.length, review: reviews.length },
        learning,
        main: intersperse(reviews, newCards),
        unavailableCount,
    };
}

export type NextStudyCard =
    | { card: FlashcardCard; kind: "new" | "learning" | "review" }
    | { card: null; nextLearningDue: Date | null };

/* The card to show now. A due learning card comes first, because its step was timed; then the
main line; then, when the main line is empty, a learning card that is due within the learn-ahead
window — so a session does not stall for a few minutes waiting on the last step. */
export function getNextStudyCard(
    queue: StudyQueue,
    now: Date,
    learnAheadSeconds: number = DEFAULT_LEARN_AHEAD_SECONDS
): NextStudyCard {
    const dueLearning = queue.learning.find((card) => card.due!.getTime() <= now.getTime());

    if (dueLearning) {
        return { card: dueLearning, kind: "learning" };
    }

    const next = queue.main[0];

    if (next) {
        return { card: next, kind: next.state === "new" ? "new" : "review" };
    }

    const soon = queue.learning.find((card) => card.due!.getTime() <= now.getTime() + learnAheadSeconds * 1000);

    if (soon) {
        return { card: soon, kind: "learning" };
    }

    return { card: null, nextLearningDue: queue.learning[0]?.due ?? null };
}
