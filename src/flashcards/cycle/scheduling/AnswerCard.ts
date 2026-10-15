import type { FlashcardCard, FlashcardCardState } from "../../structure/FlashcardCard";
import type {
    FlashcardEngineReviewSnapshot,
    FlashcardRating,
    FlashcardReviewLogEntry,
} from "../../structure/FlashcardReviewLogEntry";
import { getElapsedStudyDays, getNextCardStates } from "./NextCardStates";
import type { NextCardState, SchedulingContext } from "./NextCardStates";
import { getReviewDueDate } from "./StudyDay";

const SECONDS_PER_DAY = 86_400;

export type AnswerCardResult = {
    card: FlashcardCard;
    reviewLogEntry: FlashcardReviewLogEntry;
};

/* Answering is a pure function: card in, card and log entry out. Persisting both — atomically,
so a card can never move without its history — is the service's job. */
export function answerCard(
    card: FlashcardCard,
    rating: FlashcardRating,
    context: SchedulingContext,
    options: { engineSnapshot?: FlashcardEngineReviewSnapshot | null; timeTakenMs?: number } = {}
): AnswerCardResult {
    const states = getNextCardStates(card, context);
    const nextState = states[rating];
    const updatedCard = applyNextCardState(card, nextState, context);

    return {
        card: updatedCard,
        reviewLogEntry: {
            cardId: card.id,
            difficultyAfter: updatedCard.difficulty,
            elapsedDays: getElapsedStudyDays(card, context.now, context.rolloverHour),
            engineSnapshot: options.engineSnapshot ?? null,
            id: buildReviewLogEntryId(card.id, context.now),
            kind: getReviewKind(card.state),
            noteId: card.noteId,
            rating,
            reviewedAt: context.now,
            scheduledDays: nextState.kind === "review" ? nextState.intervalDays : 0,
            scheduledSeconds: nextState.kind === "review" ? 0 : nextState.delaySeconds,
            stabilityAfter: updatedCard.stability,
            stateAfter: updatedCard.state,
            stateBefore: card.state,
            timeTakenMs: Math.max(0, Math.round(options.timeTakenMs ?? 0)),
        },
    };
}

/* The answer is logged as the kind of card it was answered as, which is what FSRS training and
the stats screen group by. */
function getReviewKind(state: FlashcardCardState): FlashcardReviewLogEntry["kind"] {
    if (state === "review") {
        return "review";
    }

    if (state === "relearning") {
        return "relearn";
    }

    return "learn";
}

export function buildReviewLogEntryId(cardId: string, reviewedAt: Date): string {
    return `${reviewedAt.getTime()}-${cardId}`;
}

function applyNextCardState(
    card: FlashcardCard,
    nextState: NextCardState,
    context: SchedulingContext
): FlashcardCard {
    const base: FlashcardCard = {
        ...card,
        difficulty: nextState.memory.difficulty,
        lastReviewedAt: context.now,
        modifiedAt: context.now,
        reps: card.reps + 1,
        stability: nextState.memory.stability,
    };

    if (nextState.kind === "review") {
        return {
            ...base,
            due: getReviewDueDate(context.now, nextState.intervalDays, context.rolloverHour),
            intervalDays: nextState.intervalDays,
            lapses: nextState.isLapse ? card.lapses + 1 : card.lapses,
            remainingSteps: 0,
            state: "review",
        };
    }

    /* A step a day or longer behaves like a short review: it is due at the start of a study day
    rather than at an exact minute, so it lands in that day's queue instead of at 4:17am. */
    const due = nextState.delaySeconds >= SECONDS_PER_DAY
        ? getReviewDueDate(context.now, Math.round(nextState.delaySeconds / SECONDS_PER_DAY), context.rolloverHour)
        : new Date(context.now.getTime() + nextState.delaySeconds * 1000);
    const isNewLapse = card.state === "review" && nextState.kind === "relearning";

    return {
        ...base,
        due,
        intervalDays: nextState.kind === "relearning" ? nextState.returnIntervalDays : 0,
        lapses: isNewLapse ? card.lapses + 1 : card.lapses,
        remainingSteps: nextState.remainingSteps,
        state: nextState.kind,
    };
}
