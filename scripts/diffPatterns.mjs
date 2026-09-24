/* Field-level diff between the patterns in two transfer files.

Rewritten patterns are hand-transcribed, and a transcription slip is invisible in review but very
visible in generated sentences. Run this against a fresh export before deleting anything: every
line it prints should be a change you meant to make, and nothing else should appear.

Usage:
  node scripts/diffPatterns.mjs <current-export.json> <fixed-patterns.json>

Exit code is 1 if a pattern in the second file is absent from the first, since that means the
delete-then-import round trip would add rather than replace. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [currentPath, incomingPath] = process.argv.slice(2);

if (currentPath === undefined || incomingPath === undefined) {
    console.error("Usage: node scripts/diffPatterns.mjs <current-export.json> <fixed-patterns.json>");
    process.exit(2);
}

const readJson = (path) => JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));

const currentPatterns = readJson(currentPath).patterns ?? [];
const incomingPatterns = readJson(incomingPath).patterns ?? [];

const currentById = new Map(currentPatterns.map((pattern) => [pattern.id, pattern]));

/* Slots are matched by id rather than by position, so reordering a slot list is reported as a
move instead of drowning the diff in false changes. */
function normalize(pattern) {
    return {
        ...pattern,
        slots: Object.fromEntries((pattern.slots ?? []).map((slot) => [slot.id, slot])),
        slotOrder: (pattern.slots ?? []).map((slot) => slot.id),
    };
}

function describe(value) {
    if (value === undefined) return "(absent)";
    if (value === null) return "null";
    if (Array.isArray(value)) return value.length === 0 ? "[]" : JSON.stringify(value);
    if (typeof value === "object") return JSON.stringify(value);
    if (value === "") return '""';

    return typeof value === "string" ? `"${value}"` : String(value);
}

function diff(before, after, path, out) {
    if (JSON.stringify(before) === JSON.stringify(after)) return;

    const bothPlainObjects =
        before !== null && after !== null &&
        typeof before === "object" && typeof after === "object" &&
        !Array.isArray(before) && !Array.isArray(after);

    if (bothPlainObjects) {
        for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
            diff(before[key], after[key], path === "" ? key : `${path}.${key}`, out);
        }

        return;
    }

    out.push({ path, before, after });
}

let missing = 0;
let changedPatterns = 0;
let totalChanges = 0;

for (const incoming of incomingPatterns) {
    const current = currentById.get(incoming.id);

    console.log(`\n=== ${incoming.id} ===`);

    if (current === undefined) {
        missing += 1;
        console.log("  NOT IN THE CURRENT EXPORT — this would be an addition, not a replacement.");
        continue;
    }

    const changes = [];
    diff(normalize(current), normalize(incoming), "", changes);

    if (changes.length === 0) {
        console.log("  identical");
        continue;
    }

    changedPatterns += 1;
    totalChanges += changes.length;

    for (const change of changes) {
        /* Notes carry the explanation of the fix, so they always differ and would bury the
        changes that actually alter behaviour. */
        const isNote = change.path.endsWith("notes") || change.path.endsWith("learnerNote");

        console.log(`  ${isNote ? "note " : "CHANGE"} ${change.path}`);

        if (!isNote) {
            console.log(`      before: ${describe(change.before)}`);
            console.log(`      after:  ${describe(change.after)}`);
        }
    }
}

console.log(
    `\n${changedPatterns} of ${incomingPatterns.length} patterns changed, ` +
    `${totalChanges} field-level differences, ${missing} not found in the current export.`
);

if (missing > 0) {
    process.exit(1);
}
