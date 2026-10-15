/* Deterministic randomness for scheduling.

Anki seeds a card's fuzz from its id plus its repetition count, so asking "what would Good do?"
twice gives the same answer, and the interval shown on a button is the interval you get when you
press it. This does the same with a string hash, since LearnKR ids are strings. The exact numbers
differ from Anki's (Rust's RNG is not replicated); only the property matters. */
export function getSeededFraction(seed: string): number {
    let hash = 2166136261;

    for (let index = 0; index < seed.length; index += 1) {
        hash ^= seed.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }

    hash ^= hash >>> 13;
    hash = Math.imul(hash, 0x5bd1e995);
    hash ^= hash >>> 15;

    return (hash >>> 0) / 4294967296;
}

export function getCardFuzzFactor(cardId: string, reps: number): number {
    return getSeededFraction(`${cardId}:${reps}:fuzz`);
}

export function getCardLearningFuzzFactor(cardId: string, reps: number): number {
    return getSeededFraction(`${cardId}:${reps}:learning`);
}
