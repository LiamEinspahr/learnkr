/* Interval fuzz, matching Anki's rslib/src/scheduler/states/fuzz.rs.

Without it, cards learned together stay due together forever. The window grows with the interval
but in shrinking proportion: 15% of the part between 2.5 and 7 days, 10% of 7–20, 5% beyond. */
const FUZZ_RANGES = [
    { start: 2.5, end: 7, factor: 0.15 },
    { start: 7, end: 20, factor: 0.1 },
    { start: 20, end: Number.POSITIVE_INFINITY, factor: 0.05 },
];

function getFuzzDelta(intervalDays: number): number {
    if (intervalDays < 2.5) {
        return 0;
    }

    return FUZZ_RANGES.reduce(
        (delta, range) => delta + range.factor * Math.max(0, Math.min(intervalDays, range.end) - range.start),
        1
    );
}

export function getFuzzBounds(
    intervalDays: number,
    minimumDays: number,
    maximumDays: number
): [number, number] {
    const minimum = Math.min(minimumDays, maximumDays);
    const interval = Math.min(maximumDays, Math.max(minimum, intervalDays));
    const delta = getFuzzDelta(interval);
    let lower = Math.round(interval - delta);
    let upper = Math.round(interval + delta);

    lower = Math.min(maximumDays, Math.max(minimum, lower));
    upper = Math.min(maximumDays, Math.max(minimum, upper));

    if (upper === lower && upper > 2 && upper < maximumDays) {
        upper = lower + 1;
    }

    return [lower, upper];
}

/* fuzzFactor is a number in [0, 1). Passing null disables fuzz, which tests use to check the
unfuzzed interval. */
export function applyIntervalFuzz(
    intervalDays: number,
    minimumDays: number,
    maximumDays: number,
    fuzzFactor: number | null
): number {
    if (fuzzFactor === null) {
        return Math.min(maximumDays, Math.max(minimumDays, Math.round(intervalDays)));
    }

    const [lower, upper] = getFuzzBounds(intervalDays, minimumDays, maximumDays);

    return Math.floor((upper - lower + 1) * fuzzFactor + lower);
}
