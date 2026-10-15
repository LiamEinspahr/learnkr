import {
    DEFAULT_FSRS_PARAMETERS,
    getIntervalForStability,
    getMemoryStateForInterval,
    getNextMemoryState,
    getRetrievability,
    normalizeFsrsParameters,
} from "../cycle/fsrs/Fsrs";
import type { FsrsMemoryState } from "../cycle/fsrs/Fsrs";
import { applyIntervalFuzz, getFuzzBounds } from "../cycle/fsrs/IntervalFuzz";

let failureCount = 0;
let checkCount = 0;

function check(label: string, actual: unknown, expected: unknown): void {
    checkCount += 1;

    if (actual !== expected) {
        failureCount += 1;
        console.log(`  FAIL  ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function round(value: number, places: number): number {
    const scale = 10 ** places;

    return Math.round(value * scale) / scale;
}

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

/* Ground truth from a real Anki 25.09.4 collection. These are the FSRS-6 parameters of its
"Default" preset, and every expected value below is a number Anki's own Rust backend wrote into
that collection's review log or card data — not a value computed by this code. */
const ANKI_PRESET_PARAMETERS = [
    5.65410041809082, 5.65410041809082, 83.51680755615234, 83.51680755615234, 6.3666815757751465,
    0.9302630424499512, 2.9458882808685303, 0.1393064558506012, 2.030082941055298, 0.06280326843261719,
    0.95075923204422, 1.465650200843811, 0.05625706538558006, 0.2871069312095642, 1.6421163082122803,
    0.3748737871646881, 1.9027169942855835, 0.574874758720398, 0.07780950516462326, 0.11961878091096878,
    0.10000000149011612,
];

printSection("First answer (Anki review log)");

/* Hard on a new card: Anki stored d=4.832, s=5.6541. */
const afterHard = getNextMemoryState(ANKI_PRESET_PARAMETERS, null, 2, 0);
check("new card, Hard: difficulty", round(afterHard.difficulty, 3), 4.832);
check("new card, Hard: stability", round(afterHard.stability, 4), 5.6541);

/* Good on a new card: initial difficulty of Good is below 1 for these weights and clamps;
Anki stored d=1.0, s=83.5168. */
const afterGood = getNextMemoryState(ANKI_PRESET_PARAMETERS, null, 3, 0);
check("new card, Good: difficulty", round(afterGood.difficulty, 3), 1);
check("new card, Good: stability", round(afterGood.stability, 4), 83.5168);

printSection("Same-day answers (short-term stability, mean reversion)");

/* Hard, then Good later the same day: Anki stored d=2.915 and stability unchanged at 5.6541.
The difficulty only comes out right if mean reversion targets the UNCLAMPED initial difficulty
of Easy; the stability only stays put because a passing short-term answer cannot lower it. */
const hardThenGood = getNextMemoryState(ANKI_PRESET_PARAMETERS, afterHard, 3, 0);
check("Hard → Good: difficulty", round(hardThenGood.difficulty, 3), 2.915);
check("Hard → Good: stability", round(hardThenGood.stability, 4), 5.6541);

/* …and Good once more, graduating: Anki stored d=1.265. */
const thirdAnswer = getNextMemoryState(ANKI_PRESET_PARAMETERS, hardThenGood, 3, 0);
check("Hard → Good → Good: difficulty", round(thirdAnswer.difficulty, 3), 1.265);

printSection("Intervals (Anki review log)");

/* At the preset's 95% desired retention, Anki graduated s=5.6541 to 2 days and s=83.5168 to
30 days (and to 29 when fuzz chose the lower side). */
check("interval for s=5.6541 @0.95", Math.round(getIntervalForStability(ANKI_PRESET_PARAMETERS, 5.6541, 0.95)), 2);
check("interval for s=83.5168 @0.95", Math.round(getIntervalForStability(ANKI_PRESET_PARAMETERS, 83.5168, 0.95)), 30);

printSection("Model properties");

const defaults = normalizeFsrsParameters([]);

/* Stability is defined as the time for retrievability to fall to 90%. */
check("R(t = S) is 0.9", round(getRetrievability(defaults, 12, 12), 6), 0.9);
check("interval at 0.9 retention equals stability", round(getIntervalForStability(defaults, 12, 0.9), 6), 12);
check("seeded memory at 0.9: stability is the interval", round(getMemoryStateForInterval(defaults, 60, 0.9).stability, 6), 60);

const memory: FsrsMemoryState = { difficulty: 5, stability: 10 };
const recalled = getNextMemoryState(defaults, memory, 3, 10);
const forgotten = getNextMemoryState(defaults, memory, 1, 10);
check("Good after the interval increases stability", recalled.stability > memory.stability, true);
check("Again after the interval decreases stability", forgotten.stability < memory.stability, true);
check("Again raises difficulty", forgotten.difficulty > memory.difficulty, true);
check("Easy beats Good", getNextMemoryState(defaults, memory, 4, 10).stability > recalled.stability, true);

check("FSRS-5 parameters are upgraded to 21", normalizeFsrsParameters(DEFAULT_FSRS_PARAMETERS.slice(0, 19)).length, 21);
check("FSRS-5 upgrade sets decay 0.5", normalizeFsrsParameters(DEFAULT_FSRS_PARAMETERS.slice(0, 19))[20], 0.5);
check("unknown parameter lengths fall back to defaults", normalizeFsrsParameters([1, 2, 3])[0], DEFAULT_FSRS_PARAMETERS[0]);

printSection("Fuzz (Anki fuzz.rs)");

/* Below 2.5 days nothing is fuzzed. */
check("no fuzz below 2.5 days", getFuzzBounds(2, 1, 36500).join(","), "2,2");
/* 30 days: delta = 1 + 0.15·4.5 + 0.1·13 + 0.05·10 = 3.475, so 26.5..33.5 rounds to 27..33. */
check("fuzz bounds at 30 days", getFuzzBounds(30, 1, 36500).join(","), "27,33");
check("fuzz respects the maximum", getFuzzBounds(30, 1, 31).join(","), "27,31");
check("fuzz factor 0 picks the lower bound", applyIntervalFuzz(30, 1, 36500, 0), 27);
check("fuzz factor just under 1 picks the upper bound", applyIntervalFuzz(30, 1, 36500, 0.9999), 33);
check("no fuzz factor rounds", applyIntervalFuzz(29.6, 1, 36500, null), 30);

console.log(`\nRan ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} FSRS check(s) failed.`);
}

console.log("All FSRS checks passed.");
