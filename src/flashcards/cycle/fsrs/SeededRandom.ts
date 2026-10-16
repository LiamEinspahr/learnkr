import { getSeededFraction } from "../../../lib/seededRandom";

/* Deterministic randomness for scheduling.

Anki seeds a card's fuzz from its id plus its repetition count, so asking "what would Good do?"
twice gives the same answer, and the interval shown on a button is the interval you get when you
press it. This does the same with a string hash (lib/seededRandom), since LearnKR ids are strings.
The exact numbers differ from Anki's (Rust's RNG is not replicated); only the property matters. */

export function getCardFuzzFactor(cardId: string, reps: number): number {
    return getSeededFraction(`${cardId}:${reps}:fuzz`);
}

export function getCardLearningFuzzFactor(cardId: string, reps: number): number {
    return getSeededFraction(`${cardId}:${reps}:learning`);
}
