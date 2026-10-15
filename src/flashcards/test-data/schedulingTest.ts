import { answerCard } from "../cycle/scheduling/AnswerCard";
import { getCardStudyStatus } from "../cycle/scheduling/CardStatus";
import { LearningSteps } from "../cycle/scheduling/LearningSteps";
import { describeNextCardState, getNextCardStates } from "../cycle/scheduling/NextCardStates";
import type { SchedulingContext } from "../cycle/scheduling/NextCardStates";
import { getReviewDueDate, getStudyDayStart, getStudyDaysBetween } from "../cycle/scheduling/StudyDay";
import {
    createDefaultDeckConfig,
    createDefaultDecks,
    createVocabularyDeckConfig,
    VOCABULARY_DECK_ID,
} from "../defaults/BuiltInFlashcardDefaults";
import { createNewCard } from "../structure/FlashcardCard";
import type { FlashcardCard } from "../structure/FlashcardCard";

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

const deckConfig = createDefaultDeckConfig();

function contextAt(now: Date, fuzzEnabled = false): SchedulingContext {
    return { deckConfig, fuzzEnabled, now, rolloverHour: 4 };
}

function newCard(id = "note-1"): FlashcardCard {
    return createNewCard({ deckId: "default", noteId: id, notetypeId: "basic", now: new Date(2026, 0, 1), position: 1, templateId: "card1" });
}

printSection("Study days");

/* 1am belongs to the previous study day; 5am to the new one. */
check("1am is still yesterday", getStudyDayStart(new Date(2026, 4, 10, 1)).getDate(), 9);
check("5am is today", getStudyDayStart(new Date(2026, 4, 10, 5)).getDate(), 10);
check("late night to next morning is one study day", getStudyDaysBetween(new Date(2026, 4, 9, 23), new Date(2026, 4, 10, 9)), 1);
check("before and after midnight is the same study day", getStudyDaysBetween(new Date(2026, 4, 9, 23), new Date(2026, 4, 10, 2)), 0);
check("review due date lands on the rollover hour", getReviewDueDate(new Date(2026, 4, 10, 15), 3).getHours(), 4);
check("review due date is N days ahead", getReviewDueDate(new Date(2026, 4, 10, 15), 3).getDate(), 13);

printSection("Learning steps (Anki steps.rs)");

const steps = new LearningSteps([1, 10]);
check("Again is the first step", steps.getAgainDelaySeconds(), 60);
/* The 330s Anki 25.09 recorded for Hard on a new card with 1m/10m steps. */
check("Hard on the first step is the midpoint", steps.getHardDelaySeconds(2), 330);
check("Hard on a later step repeats it", steps.getHardDelaySeconds(1), 600);
check("Good moves to the next step", steps.getGoodDelaySeconds(2), 600);
check("Good on the last step graduates", steps.getGoodDelaySeconds(1), null);
check("a lone step: Hard is 1.5x", new LearningSteps([10]).getHardDelaySeconds(1), 900);

printSection("New card answers");

const start = new Date(2026, 4, 10, 15, 0, 0);
const states = getNextCardStates(newCard(), contextAt(start));
check("new card Again label", describeNextCardState(states[1]), "1m");
check("new card Hard label", describeNextCardState(states[2]), "6m");
check("new card Good label", describeNextCardState(states[3]), "10m");
check("new card Easy graduates", states[4].kind, "review");

const afterGood = answerCard(newCard(), 3, contextAt(start));
check("Good → learning", afterGood.card.state, "learning");
check("Good → one step left", afterGood.card.remainingSteps, 1);
check("Good → due in 10 minutes", afterGood.card.due?.getTime(), start.getTime() + 600_000);
check("memory state set on first answer", afterGood.card.stability !== null, true);
check("log records the state before", afterGood.reviewLogEntry.stateBefore, "new");
check("log kind is learn", afterGood.reviewLogEntry.kind, "learn");
check("log scheduled seconds", afterGood.reviewLogEntry.scheduledSeconds, 600);

const tenMinutesLater = new Date(start.getTime() + 600_000);
const graduated = answerCard(afterGood.card, 3, contextAt(tenMinutesLater));
check("second Good graduates", graduated.card.state, "review");
check("graduated interval is at least a day", graduated.card.intervalDays >= 1, true);
check("graduated card is due on a study-day boundary", graduated.card.due?.getHours(), 4);
check("reps counted", graduated.card.reps, 2);

printSection("Vocabulary preset (Anki learning steps)");

const vocabularyConfig = createVocabularyDeckConfig();
const vocabularyContext: SchedulingContext = { deckConfig: vocabularyConfig, fuzzEnabled: false, now: start, rolloverHour: 4 };
check("vocabulary preset uses Anki's 1m/10m steps", vocabularyConfig.learningStepsMinutes.join(","), "1,10");
check("vocabulary preset keeps relearning steps", vocabularyConfig.relearningStepsMinutes.length > 0, true);
check("vocabulary deck uses the vocabulary preset", createDefaultDecks(start).find((deck) => deck.id === VOCABULARY_DECK_ID)?.deckConfigId, vocabularyConfig.id);

const vocabularyGood = answerCard(newCard("vocab-2"), 3, vocabularyContext);
check("Good on a new word starts learning", vocabularyGood.card.state, "learning");
check("…and comes back in 10 minutes", vocabularyGood.card.due?.getTime(), start.getTime() + 600_000);

printSection("No learning steps (a preset configured without them)");

/* Kept although no built-in preset uses it any more: a user can still set a preset's steps to
nothing, and that path once graduated Again at Good's interval. */
const noStepsContext: SchedulingContext = { deckConfig: { ...deckConfig, learningStepsMinutes: [] }, fuzzEnabled: false, now: start, rolloverHour: 4 };
const noStepStates = getNextCardStates(newCard("vocab-1"), noStepsContext);
check("Good graduates a new card at once", noStepStates[3].kind, "review");

const againNoSteps = noStepStates[1];
const goodNoSteps = noStepStates[3];

if (againNoSteps.kind === "review" && goodNoSteps.kind === "review") {
    /* Again must not borrow Good's interval: with default FSRS weights Again is ~0.2 days → 1. */
    check("Again on a new card uses Again's own interval", againNoSteps.intervalDays, 1);
    check("Again is sooner than Good", againNoSteps.intervalDays < goodNoSteps.intervalDays, true);
} else {
    check("no-step answers graduate", false, true);
}

const noStepGood = answerCard(newCard("vocab-3"), 3, noStepsContext);
check("graduated card is a review card", noStepGood.card.state, "review");
check("graduated card is not due today", getCardStudyStatus(noStepGood.card, start), "notDue");

printSection("Review answers");

const reviewCard: FlashcardCard = {
    ...newCard("note-2"),
    difficulty: 5,
    due: new Date(2026, 4, 10, 4),
    intervalDays: 10,
    lastReviewedAt: new Date(2026, 3, 30, 12),
    reps: 4,
    stability: 10,
    state: "review",
};
const reviewStates = getNextCardStates(reviewCard, contextAt(start, true));
const hard = reviewStates[2];
const good = reviewStates[3];
const easy = reviewStates[4];

if (hard.kind === "review" && good.kind === "review" && easy.kind === "review") {
    check("Hard < Good", hard.intervalDays < good.intervalDays, true);
    check("Good < Easy", good.intervalDays < easy.intervalDays, true);
} else {
    check("passing review answers stay review cards", false, true);
}

/* The label shown is the interval the answer actually gives. */
const goodAnswer = answerCard(reviewCard, 3, contextAt(start, true));
check("button label matches the result", good.kind === "review" ? good.intervalDays : -1, goodAnswer.card.intervalDays);
check("asking twice gives the same intervals", JSON.stringify(getNextCardStates(reviewCard, contextAt(start, true))), JSON.stringify(reviewStates));

const lapse = answerCard(reviewCard, 1, contextAt(start));
check("Again on a review → relearning", lapse.card.state, "relearning");
check("Again counts a lapse", lapse.card.lapses, 1);
check("relearning keeps a return interval", lapse.card.intervalDays >= 1, true);
check("log kind is review", lapse.reviewLogEntry.kind, "review");
check("log elapsed days", lapse.reviewLogEntry.elapsedDays, 10);

const relearned = answerCard(lapse.card, 3, contextAt(new Date(start.getTime() + 600_000)));
check("Good after relearning returns to review", relearned.card.state, "review");
check("relearning Good does not count another lapse", relearned.card.lapses, 1);

const noRelearning = answerCard(reviewCard, 1, { ...contextAt(start), deckConfig: { ...deckConfig, relearningStepsMinutes: [] } });
check("Again with no relearning steps stays a review card", noRelearning.card.state, "review");
check("…and still counts a lapse", noRelearning.card.lapses, 1);

check("intervals respect the maximum", answerCard(reviewCard, 4, { ...contextAt(start), deckConfig: { ...deckConfig, maximumIntervalDays: 5 } }).card.intervalDays <= 5, true);

printSection("Card status");

check("new card", getCardStudyStatus(newCard(), start), "new");
check("overdue review", getCardStudyStatus(reviewCard, start), "due");
check("future review", getCardStudyStatus(graduated.card, start), "notDue");
check("suspended wins", getCardStudyStatus({ ...reviewCard, isSuspended: true }, start), "suspended");
check("buried until tomorrow", getCardStudyStatus({ ...reviewCard, buriedUntil: new Date(2026, 4, 11, 4) }, start), "buried");
check("expired bury is ignored", getCardStudyStatus({ ...reviewCard, buriedUntil: new Date(2026, 4, 9, 4) }, start), "due");
check("engine unavailable holds the card back", getCardStudyStatus(reviewCard, start, { status: "patternMissing", patternId: "x" }), "engineUnavailable");

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} scheduling check(s) failed.`);
}

console.log("All scheduling checks passed.");
