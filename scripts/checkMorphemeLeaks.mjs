/* Does importing these morphemes change what an existing pattern can say?

A slot with no allowedTags and no allowedMorphemeIds admits every enabled morpheme in its
category — see doesMorphemeMatchSlotTagRules, where an empty allowedTags means "no tag rule"
rather than "nothing allowed". So a new morpheme lands in every such slot sharing its category,
whether or not that was the intent.

Usage:
  node scripts/checkMorphemeLeaks.mjs <current-config.json> <incoming-transfer.json>

Exit code is 1 when a leak would actually be visible in a generated sentence, so this can gate
an import rather than just describe one. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [configPath, incomingPath] = process.argv.slice(2);

if (configPath === undefined || incomingPath === undefined) {
    console.error("Usage: node scripts/checkMorphemeLeaks.mjs <current-config.json> <incoming-transfer.json>");
    process.exit(2);
}

const readJson = (path) => JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));

const config = readJson(configPath);
const incoming = readJson(incomingPath);

const incomingMorphemes = incoming.morphemes ?? [];
const incomingByCategory = new Map();

for (const morpheme of incomingMorphemes) {
    const existing = incomingByCategory.get(morpheme.category) ?? [];
    existing.push(morpheme.korean);
    incomingByCategory.set(morpheme.category, existing);
}

console.log(
    `Incoming: ${incomingMorphemes.length} morpheme(s) across ` +
    `${incomingByCategory.size} categor(y/ies): ${[...incomingByCategory.keys()].join(", ")}\n`
);

let visibleLeaks = 0;
let maskedLeaks = 0;

for (const pattern of config.patterns ?? []) {
    for (const slot of pattern.slots ?? []) {
        if (slot.kind === "literal") continue;
        if (!incomingByCategory.has(slot.category)) continue;
        if ((slot.allowedTags ?? []).length > 0) continue;
        if ((slot.allowedMorphemeIds ?? []).length > 0) continue;

        const words = incomingByCategory.get(slot.category).join(", ");
        const alterations = slot.alterationDefinitionIds ?? [];

        /* An alteration that sets the slot's text overwrites whatever word was drawn, so the
        wrong pick never reaches the sentence. The slot is still worth naming: the next pattern
        built on it may not carry one. */
        if (alterations.length > 0) {
            maskedLeaks += 1;
            console.log(
                `  masked   ${pattern.id}.${slot.id} (${slot.category}) could draw ${words}, ` +
                `but ${alterations.join(" + ")} overwrites the text`
            );
            continue;
        }

        visibleLeaks += 1;
        console.log(
            `  LEAK     ${pattern.id}.${slot.id} (${slot.category}) can draw ${words} ` +
            `and nothing overwrites it`
        );
    }
}

if (visibleLeaks === 0 && maskedLeaks === 0) {
    console.log("No unconstrained slots in the incoming categories. Import is inert for existing patterns.");
}

console.log(`\n${visibleLeaks} visible leak(s), ${maskedLeaks} masked.`);

if (visibleLeaks > 0) {
    process.exit(1);
}
