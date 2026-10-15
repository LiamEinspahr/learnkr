import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardDeckConfig } from "../../structure/FlashcardDeck";
import type { FlashcardRating } from "../../structure/FlashcardReviewLogEntry";
import {
    getIntervalForStability,
    getNextMemoryState,
    normalizeFsrsParameters,
} from "../fsrs/Fsrs";
import type { FsrsMemoryState } from "../fsrs/Fsrs";
import { applyIntervalFuzz } from "../fsrs/IntervalFuzz";
import { getCardFuzzFactor, getCardLearningFuzzFactor } from "../fsrs/SeededRandom";
import { applyLearningFuzz, LearningSteps } from "./LearningSteps";
import { DEFAULT_ROLLOVER_HOUR, getStudyDaysBetween } from "./StudyDay";

/* What each of the four buttons would do to a card (rslib/src/scheduler/states/*.rs).

LearnKR schedules with FSRS only. Anki keeps SM-2 for collections that predate FSRS; there is no
such history here, so the SM-2 branches were left behind rather than carried as dead code. */

export type SteppedCardState = {
    /* Delay before the next showing, with learning fuzz applied. */
    delaySeconds: number;
    /* The delay the button label shows — unfuzzed, the way Anki labels it. */
    displayDelaySeconds: number;
    kind: "learning" | "relearning";
    memory: FsrsMemoryState;
    remainingSteps: number;
    /* Relearning only: the interval the card returns to once its steps are done. */
    returnIntervalDays: number;
};

export type ReviewCardState = {
    intervalDays: number;
    /* True for the Again answer on a review card, which counts as a lapse. */
    isLapse: boolean;
    kind: "review";
    memory: FsrsMemoryState;
};

export type NextCardState = SteppedCardState | ReviewCardState;

export type NextCardStates = Record<FlashcardRating, NextCardState>;

export type SchedulingContext = {
    deckConfig: FlashcardDeckConfig;
    /* False disables interval and learning fuzz, so tests can check exact intervals. */
    fuzzEnabled: boolean;
    now: Date;
    rolloverHour: number;
};

export function createSchedulingContext(
    deckConfig: FlashcardDeckConfig,
    now: Date,
    rolloverHour: number = DEFAULT_ROLLOVER_HOUR
): SchedulingContext {
    return { deckConfig, fuzzEnabled: true, now, rolloverHour };
}

type Inputs = {
    card: FlashcardCard;
    context: SchedulingContext;
    fuzzFactor: number | null;
    learningFuzzFactor: number;
    maximumDays: number;
    memoryAfter: Record<FlashcardRating, FsrsMemoryState>;
    rawIntervals: Record<FlashcardRating, number>;
};

/* Days since the card was last answered, in study days. A new card has no history, and its
first answer is read as day zero. */
export function getElapsedStudyDays(card: FlashcardCard, now: Date, rolloverHour: number): number {
    if (card.lastReviewedAt === null) {
        return 0;
    }

    return Math.max(0, getStudyDaysBetween(card.lastReviewedAt, now, rolloverHour));
}

export function getNextCardStates(card: FlashcardCard, context: SchedulingContext): NextCardStates {
    const parameters = normalizeFsrsParameters(context.deckConfig.fsrsParameters);
    const memory: FsrsMemoryState | null = card.stability !== null && card.difficulty !== null
        ? { difficulty: card.difficulty, stability: card.stability }
        : null;
    const elapsedDays = getElapsedStudyDays(card, context.now, context.rolloverHour);
    const memoryAfter = {} as Record<FlashcardRating, FsrsMemoryState>;
    const rawIntervals = {} as Record<FlashcardRating, number>;

    for (const rating of [1, 2, 3, 4] as FlashcardRating[]) {
        memoryAfter[rating] = getNextMemoryState(parameters, memory, rating, elapsedDays);
        rawIntervals[rating] = getIntervalForStability(
            parameters,
            memoryAfter[rating].stability,
            context.deckConfig.desiredRetention
        );
    }

    const inputs: Inputs = {
        card,
        context,
        fuzzFactor: context.fuzzEnabled ? getCardFuzzFactor(card.id, card.reps) : null,
        learningFuzzFactor: context.fuzzEnabled ? getCardLearningFuzzFactor(card.id, card.reps) : 0,
        maximumDays: Math.max(1, context.deckConfig.maximumIntervalDays),
        memoryAfter,
        rawIntervals,
    };

    if (card.state === "new") {
        const steps = new LearningSteps(context.deckConfig.learningStepsMinutes);

        return getLearningStates(inputs, steps, steps.getCount());
    }

    if (card.state === "learning") {
        return getLearningStates(inputs, new LearningSteps(context.deckConfig.learningStepsMinutes), card.remainingSteps);
    }

    if (card.state === "relearning") {
        return getRelearningStates(inputs, new LearningSteps(context.deckConfig.relearningStepsMinutes), card.remainingSteps);
    }

    return getReviewStates(inputs, new LearningSteps(context.deckConfig.relearningStepsMinutes));
}

function fuzzInterval(inputs: Inputs, intervalDays: number, minimumDays: number): number {
    return applyIntervalFuzz(intervalDays, Math.min(minimumDays, inputs.maximumDays), inputs.maximumDays, inputs.fuzzFactor);
}

function stepped(
    inputs: Inputs,
    kind: SteppedCardState["kind"],
    rating: FlashcardRating,
    delaySeconds: number,
    remainingSteps: number,
    returnIntervalDays: number
): SteppedCardState {
    return {
        delaySeconds: applyLearningFuzz(delaySeconds, inputs.learningFuzzFactor),
        displayDelaySeconds: delaySeconds,
        kind,
        memory: inputs.memoryAfter[rating],
        remainingSteps,
        returnIntervalDays,
    };
}

function review(inputs: Inputs, rating: FlashcardRating, intervalDays: number, isLapse = false): ReviewCardState {
    return { intervalDays, isLapse, kind: "review", memory: inputs.memoryAfter[rating] };
}

/* Graduating Good uses FSRS's Good interval; Easy must land at least a day beyond whatever Good
would have given, so the two buttons can never show the same interval. */
function getGraduatingIntervals(inputs: Inputs): { easy: number; good: number } {
    const good = fuzzInterval(inputs, Math.max(1, Math.round(inputs.rawIntervals[3])), 1);
    const easy = fuzzInterval(inputs, inputs.rawIntervals[4], good + 1);

    return { easy, good };
}

/* With no learning steps, every answer graduates — but each to its OWN FSRS interval, as in
Anki's learning.rs. Again and Hard must not borrow Good's interval: "Forgot" on a brand-new word
would otherwise schedule it days out, the opposite of what was pressed. */
function getLearningStates(inputs: Inputs, steps: LearningSteps, remainingSteps: number): NextCardStates {
    const graduation = getGraduatingIntervals(inputs);
    const againDelay = steps.getAgainDelaySeconds();
    const hardDelay = steps.getHardDelaySeconds(remainingSteps);
    const goodDelay = steps.getGoodDelaySeconds(remainingSteps);

    return {
        1: againDelay === null ? review(inputs, 1, fuzzInterval(inputs, inputs.rawIntervals[1], 1)) : stepped(inputs, "learning", 1, againDelay, steps.getCount(), 0),
        2: hardDelay === null ? review(inputs, 2, fuzzInterval(inputs, inputs.rawIntervals[2], 1)) : stepped(inputs, "learning", 2, hardDelay, remainingSteps, 0),
        3: goodDelay === null ? review(inputs, 3, graduation.good) : stepped(inputs, "learning", 3, goodDelay, Math.max(1, remainingSteps - 1), 0),
        4: review(inputs, 4, graduation.easy),
    };
}

function getRelearningStates(inputs: Inputs, steps: LearningSteps, remainingSteps: number): NextCardStates {
    const returnInterval = Math.max(1, inputs.card.intervalDays);
    const againDelay = steps.getAgainDelaySeconds();
    const hardDelay = steps.getHardDelaySeconds(remainingSteps);
    const goodDelay = steps.getGoodDelaySeconds(remainingSteps);
    const good: NextCardState = goodDelay === null
        ? review(inputs, 3, fuzzInterval(inputs, inputs.rawIntervals[3], 1))
        : stepped(inputs, "relearning", 3, goodDelay, Math.max(1, remainingSteps - 1), returnInterval);
    const easyMinimum = (good.kind === "review" ? good.intervalDays : 0) + 1;

    return {
        1: againDelay === null ? review(inputs, 1, returnInterval) : stepped(inputs, "relearning", 1, againDelay, steps.getCount(), returnInterval),
        2: hardDelay === null ? review(inputs, 2, returnInterval) : stepped(inputs, "relearning", 2, hardDelay, remainingSteps, returnInterval),
        3: good,
        4: review(inputs, 4, fuzzInterval(inputs, inputs.rawIntervals[4], easyMinimum)),
    };
}

/* Passing answers must stay strictly ordered (Hard < Good < Easy) even when FSRS's raw
intervals are close, so each is fuzzed with the previous one plus a day as its floor. */
function getReviewStates(inputs: Inputs, relearningSteps: LearningSteps): NextCardStates {
    const lapseInterval = fuzzInterval(inputs, inputs.rawIntervals[1], 1);
    const againDelay = relearningSteps.getAgainDelaySeconds();
    const hard = fuzzInterval(inputs, inputs.rawIntervals[2], 1);
    const good = fuzzInterval(inputs, inputs.rawIntervals[3], hard + 1);
    const easy = fuzzInterval(inputs, inputs.rawIntervals[4], good + 1);
    const again: NextCardState = againDelay === null
        ? review(inputs, 1, lapseInterval, true)
        : stepped(inputs, "relearning", 1, againDelay, relearningSteps.getCount(), lapseInterval);

    return {
        1: again,
        2: review(inputs, 2, hard),
        3: review(inputs, 3, good),
        4: review(inputs, 4, easy),
    };
}

/* Button label text: "1m", "10m", "4d", "1.2mo", "2y". */
export function describeNextCardState(state: NextCardState): string {
    if (state.kind === "review") {
        return formatDays(state.intervalDays);
    }

    return formatSeconds(state.displayDelaySeconds);
}

export function formatSeconds(seconds: number): string {
    if (seconds < 60) {
        return `${Math.round(seconds)}s`;
    }

    if (seconds < 3600) {
        return `${Math.round(seconds / 60)}m`;
    }

    if (seconds < 86_400) {
        return `${trimDecimal(seconds / 3600)}h`;
    }

    return formatDays(seconds / 86_400);
}

export function formatDays(days: number): string {
    if (days < 1) {
        return formatSeconds(days * 86_400);
    }

    if (days < 30) {
        return `${Math.round(days)}d`;
    }

    if (days < 365) {
        return `${trimDecimal(days / 30)}mo`;
    }

    return `${trimDecimal(days / 365)}y`;
}

function trimDecimal(value: number): string {
    return String(Math.round(value * 10) / 10);
}
