/* FSRS-6, the memory model Anki 25.x schedules with, as pure functions over a parameter array.

Ported from the Anki clone in the reverse-engineering project, where every formula below was
checked against values Anki's own Rust backend wrote into a real review log (stability and
difficulty to stored precision, and the resulting intervals). Two details are easy to get wrong
and were confirmed there rather than assumed:

- mean reversion pulls toward the UNCLAMPED initial difficulty of Easy, which is below 1;
- same-day reviews use the short-term formula, and a pass can never lower stability. */

export const MINIMUM_STABILITY = 0.001;
export const MAXIMUM_STABILITY = 36500;

/* fsrs-rs default parameters for FSRS-6 (21 weights). Used until a preset has been optimized. */
export const DEFAULT_FSRS_PARAMETERS: number[] = [
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
    1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];

export type FsrsMemoryState = {
    difficulty: number;
    stability: number;
};

export type FsrsGrade = 1 | 2 | 3 | 4;

function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value));
}

/* Older parameter sets are still valid input: FSRS-4.5 had 17 weights and FSRS-5 had 19. The
missing weights default to the values that make the newer terms vanish, which is exactly how
fsrs-rs upgrades them. */
export function normalizeFsrsParameters(parameters: number[]): number[] {
    if (parameters.length === 21) {
        return [...parameters];
    }

    if (parameters.length === 19) {
        return [...parameters, 0, 0.5];
    }

    if (parameters.length === 17) {
        return [...parameters, 0, 0, 0, 0.5];
    }

    return [...DEFAULT_FSRS_PARAMETERS];
}

function getDecay(parameters: number[]): number {
    return -parameters[20];
}

function getFactor(parameters: number[]): number {
    return Math.pow(0.9, 1 / getDecay(parameters)) - 1;
}

/* Probability of recalling the card after elapsedDays, given its stability. */
export function getRetrievability(
    parameters: number[],
    elapsedDays: number,
    stability: number
): number {
    return Math.pow(1 + (getFactor(parameters) * elapsedDays) / stability, getDecay(parameters));
}

/* The interval, in fractional days, at which retrievability falls to desiredRetention. Rounding,
fuzz and the maximum interval are the caller's business. */
export function getIntervalForStability(
    parameters: number[],
    stability: number,
    desiredRetention: number
): number {
    return (stability / getFactor(parameters)) * (Math.pow(desiredRetention, 1 / getDecay(parameters)) - 1);
}

function getInitialStability(parameters: number[], grade: FsrsGrade): number {
    return Math.max(MINIMUM_STABILITY, parameters[grade - 1]);
}

function getRawInitialDifficulty(parameters: number[], grade: FsrsGrade): number {
    return parameters[4] - Math.exp(parameters[5] * (grade - 1)) + 1;
}

function getInitialDifficulty(parameters: number[], grade: FsrsGrade): number {
    return clamp(getRawInitialDifficulty(parameters, grade), 1, 10);
}

function getNextDifficulty(parameters: number[], difficulty: number, grade: FsrsGrade): number {
    const delta = -parameters[6] * (grade - 3);
    const damped = difficulty + (delta * (10 - difficulty)) / 9;
    const reverted =
        parameters[7] * getRawInitialDifficulty(parameters, 4) + (1 - parameters[7]) * damped;

    return clamp(reverted, 1, 10);
}

function getRecallStability(
    parameters: number[],
    difficulty: number,
    stability: number,
    retrievability: number,
    grade: FsrsGrade
): number {
    const hardPenalty = grade === 2 ? parameters[15] : 1;
    const easyBonus = grade === 4 ? parameters[16] : 1;

    return stability * (
        1 +
        Math.exp(parameters[8]) *
        (11 - difficulty) *
        Math.pow(stability, -parameters[9]) *
        (Math.exp((1 - retrievability) * parameters[10]) - 1) *
        hardPenalty *
        easyBonus
    );
}

/* A lapse can never leave a card more stable than the short-term formula would after an Again,
which is the cap FSRS-5 introduced. */
function getForgetStability(
    parameters: number[],
    difficulty: number,
    stability: number,
    retrievability: number
): number {
    const forgotten =
        parameters[11] *
        Math.pow(difficulty, -parameters[12]) *
        (Math.pow(stability + 1, parameters[13]) - 1) *
        Math.exp((1 - retrievability) * parameters[14]);
    const ceiling = stability / Math.exp(parameters[17] * parameters[18]);

    return Math.min(forgotten, ceiling);
}

function getShortTermStability(parameters: number[], stability: number, grade: FsrsGrade): number {
    let increase =
        Math.exp(parameters[17] * (grade - 3 + parameters[18])) * Math.pow(stability, -parameters[19]);

    if (grade >= 3) {
        increase = Math.max(increase, 1);
    }

    return stability * increase;
}

/* The memory state after one answer. elapsedDays is measured in study days, so 0 means "again
today" and selects the short-term formula. */
export function getNextMemoryState(
    parameters: number[],
    memory: FsrsMemoryState | null,
    grade: FsrsGrade,
    elapsedDays: number
): FsrsMemoryState {
    if (memory === null) {
        return {
            difficulty: getInitialDifficulty(parameters, grade),
            stability: clamp(getInitialStability(parameters, grade), MINIMUM_STABILITY, MAXIMUM_STABILITY),
        };
    }

    let stability: number;

    if (elapsedDays === 0) {
        stability = getShortTermStability(parameters, memory.stability, grade);
    } else {
        const retrievability = getRetrievability(parameters, elapsedDays, memory.stability);

        stability = grade === 1
            ? getForgetStability(parameters, memory.difficulty, memory.stability, retrievability)
            : getRecallStability(parameters, memory.difficulty, memory.stability, retrievability, grade);
    }

    return {
        difficulty: getNextDifficulty(parameters, memory.difficulty, grade),
        stability: clamp(stability, MINIMUM_STABILITY, MAXIMUM_STABILITY),
    };
}

/* A starting memory state for a card that only has an interval to go on — used when seeding
cards from LearnKR's old two-month review stamp. At desiredRetention 0.9, stability IS the
interval (that is FSRS's definition of stability), so only the difficulty is a guess. */
export function getMemoryStateForInterval(
    parameters: number[],
    intervalDays: number,
    desiredRetention: number
): FsrsMemoryState {
    const stability =
        (intervalDays * getFactor(parameters)) / (Math.pow(desiredRetention, 1 / getDecay(parameters)) - 1);

    return {
        difficulty: 5,
        stability: clamp(stability, MINIMUM_STABILITY, MAXIMUM_STABILITY),
    };
}
