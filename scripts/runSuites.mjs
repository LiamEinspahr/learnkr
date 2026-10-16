/* Runs the hand-rolled test suites: each is a TS file in a test-data folder that throws (or sets
 * a failing exit code) when a check fails.
 *
 *     node scripts/runSuites.mjs <suite or group>...     e.g.  engine   hangul fsrs
 *     node scripts/runSuites.mjs --list
 *
 * Everything asked for is bundled in ONE Vite SSR build (the suites share most of the engine, so
 * this is far faster than a build per suite), then each suite runs in its own Node process, so one
 * suite's module state or open Firestore connection cannot leak into the next. A failing suite does
 * not stop the run; the summary at the end lists every result, and the exit code is non-zero if
 * any failed. The emulator group needs the Firebase emulators running (npm run test:emulator).
 */
import { spawnSync } from "node:child_process";
import { build } from "vite";

/* The single list of suites. A group runs its suites in the order listed here. */
const SUITES = [
    { name: "hangul", file: "src/engine/test-data/hangulTest.ts", group: "engine" },
    { name: "resolve-pattern", file: "src/engine/test-data/resolvePatternTest.ts", group: "engine" },
    { name: "features", file: "src/engine/test-data/engineFeatureControlTest.ts", group: "engine" },
    { name: "alterations", file: "src/engine/test-data/newAlterationRulesTest.ts", group: "engine" },
    { name: "patterns", file: "src/engine/test-data/fixedPatternsTest.ts", group: "engine" },
    { name: "coverage", file: "src/engine/test-data/coveragePatternsTest.ts", group: "engine" },
    { name: "profiles", file: "src/engine/test-data/generationProfilesTest.ts", group: "engine" },
    { name: "nuance", file: "src/engine/test-data/nuancePatternsTest.ts", group: "engine" },

    /* Checks of one-off batches (reported-patterns.json, grammar-fixes.json); kept out of the
    engine group, as they always have been. */
    { name: "reported", file: "src/engine/test-data/reportedPatternsTest.ts", group: "batches" },
    { name: "grammar", file: "src/engine/test-data/grammarFixesTest.ts", group: "batches" },

    /* Reports to read, not pass/fail checks. */
    { name: "irregulars-audit", file: "src/engine/test-data/irregularAudit.ts", group: "audits" },
    { name: "register-audit", file: "src/engine/test-data/patternRegisterAudit.ts", group: "audits" },

    { name: "fsrs", file: "src/flashcards/test-data/fsrsTest.ts", group: "flashcards" },
    { name: "scheduling", file: "src/flashcards/test-data/schedulingTest.ts", group: "flashcards" },
    { name: "generation", file: "src/flashcards/test-data/cardGenerationTest.ts", group: "flashcards" },
    { name: "engine-availability", file: "src/flashcards/test-data/engineCardAvailabilityTest.ts", group: "flashcards" },
    { name: "vocabulary", file: "src/flashcards/test-data/vocabularyMigrationTest.ts", group: "flashcards" },
    { name: "renderer", file: "src/flashcards/test-data/templateRendererTest.ts", group: "flashcards" },
    { name: "queue", file: "src/flashcards/test-data/studyQueueTest.ts", group: "flashcards" },
    { name: "anki", file: "src/flashcards/test-data/ankiFormatTest.ts", group: "flashcards" },
    { name: "editing", file: "src/flashcards/test-data/editingTest.ts", group: "flashcards" },
    { name: "quiz", file: "src/flashcards/test-data/quizTest.ts", group: "flashcards" },
    { name: "organizing", file: "src/flashcards/test-data/organizingTest.ts", group: "flashcards" },
    { name: "engine-cards", file: "src/flashcards/test-data/engineCardGenerationTest.ts", group: "flashcards" },

    /* Need the Firestore and Auth emulators. */
    { name: "flashcard-service", file: "src/flashcards/test-data/flashcardServiceEmulatorTest.ts", group: "emulator" },
    { name: "engine-storage", file: "src/engine/test-data/engineStorageEmulatorTest.ts", group: "emulator" },
];

const OUT_DIR = ".engine-test";
const groups = [...new Set(SUITES.map((suite) => suite.group))];

for (const group of groups) {
    if (SUITES.some((suite) => suite.name === group)) {
        throw new Error(`"${group}" is both a suite and a group name.`);
    }
}

function selectSuites(requested) {
    const selected = [];

    for (const name of requested) {
        const matches = SUITES.filter((suite) => suite.name === name || suite.group === name);

        if (matches.length === 0) {
            console.error(`Unknown suite or group "${name}". Run with --list to see them.`);
            process.exit(2);
        }

        for (const suite of matches) {
            if (!selected.includes(suite)) {
                selected.push(suite);
            }
        }
    }

    return selected;
}

const args = process.argv.slice(2);

if (args.length === 0 || args.includes("--list")) {
    for (const group of groups) {
        console.log(`${group}: ${SUITES.filter((suite) => suite.group === group).map((suite) => suite.name).join(", ")}`);
    }

    process.exit(args.length === 0 ? 2 : 0);
}

const suites = selectSuites(args);
const buildStarted = Date.now();

await build({
    configFile: "scripts/engine-test.vite.config.mjs",
    logLevel: "warn",
    build: {
        ssr: true,
        outDir: OUT_DIR,
        emptyOutDir: true,
        rollupOptions: {
            input: Object.fromEntries(suites.map((suite) => [suite.name, suite.file])),
            output: { entryFileNames: "[name].js" },
        },
    },
});

console.log(`Built ${suites.length} suite(s) in ${((Date.now() - buildStarted) / 1000).toFixed(1)}s.`);

const results = [];

for (const suite of suites) {
    console.log(`\n================ ${suite.name} (${suite.file}) ================`);

    const started = Date.now();
    const run = spawnSync(process.execPath, [`${OUT_DIR}/${suite.name}.js`], { stdio: "inherit" });

    results.push({ name: suite.name, passed: run.status === 0, seconds: (Date.now() - started) / 1000 });
}

console.log("\n================ summary ================");

for (const result of results) {
    console.log(`  ${result.passed ? "pass" : "FAIL"}  ${result.name.padEnd(22)} ${result.seconds.toFixed(1)}s`);
}

const failed = results.filter((result) => !result.passed);

console.log(failed.length === 0 ? `\nAll ${results.length} suite(s) passed.` : `\n${failed.length} of ${results.length} suite(s) failed.`);
process.exitCode = failed.length === 0 ? 0 : 1;
