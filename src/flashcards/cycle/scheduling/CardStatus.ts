import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { EngineCardAvailability } from "../engine/EngineCardAvailability";

/* Why a card is or isn't up for study right now, as one answer. The order of the checks is the
order of precedence: a suspended card is reported as suspended even if it is also overdue, and an
engine card the engine cannot serve is held back before its due date is even considered. */
export type CardStudyStatus =
    | "suspended"
    | "buried"
    | "engineUnavailable"
    | "new"
    | "due"
    | "notDue";

export function getCardStudyStatus(
    card: FlashcardCard,
    now: Date,
    engineAvailability: EngineCardAvailability | null = null
): CardStudyStatus {
    if (card.isSuspended) {
        return "suspended";
    }

    if (card.buriedUntil !== null && card.buriedUntil.getTime() > now.getTime()) {
        return "buried";
    }

    if (engineAvailability !== null && engineAvailability.status !== "available") {
        return "engineUnavailable";
    }

    if (card.state === "new") {
        return "new";
    }

    if (card.due !== null && card.due.getTime() <= now.getTime()) {
        return "due";
    }

    return "notDue";
}

/* "Needs review" in the vocabulary table's sense: due now, or never studied at all. */
export function doesCardNeedReview(card: FlashcardCard, now: Date): boolean {
    const status = getCardStudyStatus(card, now);

    return status === "new" || status === "due";
}
