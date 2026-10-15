import { getRemainingLimits, getStudiedToday, recordAnswerInDecks } from "../cycle/queue/DailyLimits";
import { buildDeckTree, getDeckWithAncestors, getDeckWithDescendants } from "../cycle/queue/DeckTree";
import { buildStudyQueue, getNextStudyCard, intersperse } from "../cycle/queue/StudyQueue";
import { getStudyDayStart } from "../cycle/scheduling/StudyDay";
import { createDefaultDeckConfig } from "../defaults/BuiltInFlashcardDefaults";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardCard } from "../structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../structure/FlashcardDeck";

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (actual !== expected) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

const now = new Date(2026, 4, 10, 15, 0, 0);
const today = getStudyDayStart(now);

function deck(id: string, name: string, deckConfigId = "default"): FlashcardDeck {
    return { createdAt: now, dailyCounts: null, deckConfigId, description: "", id, modifiedAt: now, name };
}

const decks = [deck("korean", "Korean"), deck("grammar", "Korean::Grammar"), deck("vocab", "Korean::Vocab"), deck("other", "Other")];
const config: FlashcardDeckConfig = { ...createDefaultDeckConfig(), newCardsPerDay: 3, reviewsPerDay: 4 };

let nextId = 0;

function newCardIn(deckId: string, position: number): FlashcardCard {
    nextId += 1;

    return createNewCard({ deckId, noteId: `n${nextId}`, notetypeId: "basic", now, position, templateId: "card1" });
}

function reviewIn(deckId: string, dueDaysAgo: number): FlashcardCard {
    const card = newCardIn(deckId, 0);
    const due = new Date(today);

    due.setDate(due.getDate() - dueDaysAgo);

    return { ...card, difficulty: 5, due, intervalDays: 5, lastReviewedAt: new Date(2026, 3, 1), reps: 3, stability: 5, state: "review" };
}

function learningIn(deckId: string, dueInMinutes: number): FlashcardCard {
    return { ...newCardIn(deckId, 0), difficulty: 5, due: new Date(now.getTime() + dueInMinutes * 60_000), remainingSteps: 1, reps: 1, stability: 1, state: "learning" };
}

printSection("Deck tree");

check("descendants of Korean", getDeckWithDescendants(decks, decks[0]).length, 3);
check("ancestors of Korean::Grammar", getDeckWithAncestors(decks, decks[1]).map((d) => d.id).join(","), "grammar,korean");
check("tree roots", buildDeckTree(decks).map((node) => node.label).join(","), "Korean,Other");
check("tree children", buildDeckTree(decks)[0].children.map((node) => node.label).join(","), "Grammar,Vocab");

printSection("Intersperse");

check("new cards spread through reviews", intersperse(["r", "r", "r", "r", "r", "r"], ["N", "N"]).join(""), "rrNrrNrr");
check("no reviews: new only", intersperse([], ["N"]).join(""), "N");

printSection("Limits");

const cards: FlashcardCard[] = [
    ...[1, 2, 3, 4, 5].map((position) => newCardIn("grammar", position)),
    ...[1, 2].map((position) => newCardIn("vocab", position + 10)),
    reviewIn("grammar", 3), reviewIn("grammar", 1), reviewIn("vocab", 0), reviewIn("vocab", 2), reviewIn("vocab", 5),
    reviewIn("other", 1),
    learningIn("grammar", 5), learningIn("grammar", 600),
    { ...reviewIn("grammar", 1), isSuspended: true },
];
const queue = buildStudyQueue({ cards, deckConfigs: [config], decks, now, rootDeckId: "korean" });

check("parent new limit caps subdecks combined", queue.counts.new, 3);
check("parent review limit caps subdecks combined", queue.counts.review, 4);
check("learning cards due today are not limited", queue.counts.learning, 2);
check("suspended cards are excluded", queue.main.some((card) => card.isSuspended), false);
check("other decks are excluded", queue.main.some((card) => card.deckId === "other"), false);
check("reviews: most overdue first", queue.main.filter((card) => card.state === "review")[0].due!.getTime() <= queue.main.filter((card) => card.state === "review")[1].due!.getTime(), true);
check("new cards: deck order then position", queue.main.filter((card) => card.state === "new").map((card) => card.position).join(","), "1,2,3");

const grammarOnly = buildStudyQueue({ cards, deckConfigs: [config], decks, now, rootDeckId: "grammar" });
check("studying a subdeck ignores the parent's limit", grammarOnly.counts.new, 3);
check("subdeck reviews only its own cards", grammarOnly.counts.review, 2);

printSection("Next card");

const first = getNextStudyCard(queue, now);
check("main line before a learning card not yet due", first.card?.state === "learning", false);

const dueLearning = buildStudyQueue({ cards: [...cards, learningIn("grammar", -1)], deckConfigs: [config], decks, now, rootDeckId: "korean" });
check("a due learning card comes first", getNextStudyCard(dueLearning, now).card?.state, "learning");

const onlyLearning = buildStudyQueue({ cards: [learningIn("grammar", 10)], deckConfigs: [config], decks, now, rootDeckId: "korean" });
check("learn ahead when nothing else is left", getNextStudyCard(onlyLearning, now).card !== null, true);

const laterLearning = buildStudyQueue({ cards: [learningIn("grammar", 60)], deckConfigs: [config], decks, now, rootDeckId: "korean" });
const finished = getNextStudyCard(laterLearning, now);
check("finished when the next learning card is beyond learn-ahead", finished.card, null);
check("reports when the next learning card is due", finished.card === null && finished.nextLearningDue !== null, true);

check("unavailable engine cards are counted and held back", buildStudyQueue({ cards, deckConfigs: [config], decks, isCardAvailable: (card) => card.deckId !== "vocab", now, rootDeckId: "korean" }).unavailableCount, 5);

printSection("Daily counts");

const answeredGrammar = recordAnswerInDecks(decks, decks[1], "new", today);
check("a new answer counts on the deck and its parents", answeredGrammar.map((d) => d.id).join(","), "grammar,korean");
check("counter incremented", getStudiedToday(answeredGrammar[1], today).newCards, 1);
check("learning answers count against nothing", recordAnswerInDecks(decks, decks[1], "learning", today).length, 0);
check("review answers count reviews", getStudiedToday(recordAnswerInDecks(decks, decks[1], "review", today)[0], today).reviews, 1);

const yesterday = new Date(today);
yesterday.setDate(yesterday.getDate() - 1);
const staleDeck: FlashcardDeck = { ...decks[0], dailyCounts: { newCards: 3, reviews: 4, studyDayStart: yesterday } };
check("yesterday's counts read as zero", getRemainingLimits(staleDeck, config, today).newRemaining, 3);

const usedDeck: FlashcardDeck = { ...decks[0], dailyCounts: { newCards: 2, reviews: 4, studyDayStart: today } };
check("today's counts reduce the limit", getRemainingLimits(usedDeck, config, today).newRemaining, 1);
check("a used-up review limit is zero, never negative", getRemainingLimits(usedDeck, config, today).reviewRemaining, 0);

const limitedQueue = buildStudyQueue({ cards, deckConfigs: [config], decks: decks.map((d) => (d.id === "korean" ? usedDeck : d)), now, rootDeckId: "korean" });
check("queue honours today's counts", `${limitedQueue.counts.new}/${limitedQueue.counts.review}`, "1/0");

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} study queue check(s) failed.`);
}

console.log("All study queue checks passed.");
