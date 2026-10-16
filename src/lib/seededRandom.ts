/* Deterministic randomness from a string seed, shared by the engine and flashcards. Neither owns
it: flashcards seed scheduling fuzz, queue order and quiz shuffles with it, and the engine accepts
a seeded source for any generation that must be repeatable.

The numbers must never change for a given seed. A card's fuzz is seeded from its id and repetition
count so the interval shown on a button is the one you get when you press it; an engine card's
question and answer sides each regenerate the sentence from the same seed. */

/* A string hashed to a fraction in [0, 1): FNV-1a, then a murmur-style finaliser to spread the
low bits. */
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

/* A sequence of fractions in [0, 1) from a seed (mulberry32), for a caller that needs many draws,
such as one engine generation. Same seed, same sequence. */
export function createSeededRandom(seed: string): () => number {
    let state = Math.floor(getSeededFraction(seed) * 4294967296) >>> 0;

    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = state;

        mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
}
