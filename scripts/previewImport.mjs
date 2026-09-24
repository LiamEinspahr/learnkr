/* What will the import panel say about this file?

The transfer merge is ADD-ONLY: an id that already exists is skipped, not overwritten. So the two
questions worth answering before clicking Apply are "how many of these are actually new" and "does
anything they point at not exist yet". This mirrors the panel's own arithmetic against a config
export, so the answer is available before the browser is open.

Usage:
  node scripts/previewImport.mjs <current-config.json> <transfer.json>

Exit code is 1 when the file would add nothing (every id already exists - usually a sign the
import already happened) or when a record it adds points at something missing.
*/

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [configPath, transferPath] = process.argv.slice(2);

if (configPath === undefined || transferPath === undefined) {
    console.error("Usage: node scripts/previewImport.mjs <current-config.json> <transfer.json>");
    process.exit(2);
}

const readJson = (path) => JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));

const current = readJson(configPath);
const incoming = readJson(transferPath);

/* Sections keyed by id, so "already here" can be counted. configLists hold bare strings rather
than records, which is why they are listed separately. */
const RECORD_SECTIONS = [
    ["patterns", "Patterns"],
    ["morphemes", "Morphemes"],
    ["alterationDefinitions", "Alteration Rules"],
    ["generationProfiles", "Generation Profiles"],
    ["patternTemplates", "Pattern Templates"],
    ["morphemeTemplates", "Morpheme Templates"],
    ["alterationTemplates", "Alteration Templates"],
    ["constructionTemplates", "Construction Templates"],
];

const CONFIG_LISTS = [
    "tags",
    "morphemeCategories",
    "slotRoles",
    "constructionTypes",
    "numericCategories",
];

let addedTotal = 0;
let skippedTotal = 0;

console.log(`\n=== ${transferPath} against ${configPath} ===\n`);

/* Built as the merge would leave it, because a reference check against the config as it is now
would flag ids this same file is about to add. */
const merged = {
    morphemeIds: new Set((current.morphemes ?? []).map((item) => item.id)),
    alterationIds: new Set((current.alterationDefinitions ?? []).map((item) => item.id)),
    tags: new Set(current.configLists?.tags ?? []),
    categories: new Set(current.configLists?.morphemeCategories ?? []),
    roles: new Set(current.configLists?.slotRoles ?? []),
    constructionTypes: new Set(current.configLists?.constructionTypes ?? []),
    naturalnessTags: new Set(current.naturalnessTags ?? []),
};

for (const item of incoming.morphemes ?? []) merged.morphemeIds.add(item.id);
for (const item of incoming.alterationDefinitions ?? []) merged.alterationIds.add(item.id);
for (const tag of incoming.configLists?.tags ?? []) merged.tags.add(tag);
for (const value of incoming.configLists?.morphemeCategories ?? []) merged.categories.add(value);
for (const value of incoming.configLists?.slotRoles ?? []) merged.roles.add(value);
for (const value of incoming.configLists?.constructionTypes ?? []) merged.constructionTypes.add(value);
for (const tag of incoming.naturalnessTags ?? []) merged.naturalnessTags.add(tag);

const addedPatternIds = new Set();

for (const [key, label] of RECORD_SECTIONS) {
    const items = incoming[key];

    if (!Array.isArray(items) || items.length === 0) continue;

    const existing = new Set((current[key] ?? []).map((item) => item.id));
    const added = items.filter((item) => !existing.has(item.id));
    const skipped = items.filter((item) => existing.has(item.id));

    addedTotal += added.length;
    skippedTotal += skipped.length;

    if (key === "patterns") {
        for (const item of added) addedPatternIds.add(item.id);
    }

    console.log(
        `  ${label.padEnd(22)} +${String(added.length).padStart(3)} new   ` +
        `${String(skipped.length).padStart(3)} already here`
    );

    if (skipped.length > 0) {
        console.log(`      skipped: ${skipped.map((item) => item.id).join(", ")}`);
    }
}

for (const list of CONFIG_LISTS) {
    const values = incoming.configLists?.[list];

    if (!Array.isArray(values) || values.length === 0) continue;

    const existing = new Set(current.configLists?.[list] ?? []);
    const added = values.filter((value) => !existing.has(value));

    addedTotal += added.length;
    skippedTotal += values.length - added.length;

    console.log(
        `  ${`configLists.${list}`.padEnd(22) } +${String(added.length).padStart(3)} new   ` +
        `${String(values.length - added.length).padStart(3)} already here`
    );

    if (added.length > 0) {
        console.log(`      adding: ${added.join(", ")}`);
    }
}

/* ---------------------------------------------------------------- references */

const dangling = [];

function check(source, field, known, values) {
    for (const value of values) {
        if (value === null || value === undefined || value === "") continue;
        if (known.has(value)) continue;

        dangling.push(`${source} · ${field} -> ${value}`);
    }
}

for (const pattern of incoming.patterns ?? []) {
    if (!addedPatternIds.has(pattern.id)) continue;

    const source = `pattern ${pattern.id}`;
    const siblingIds = new Set((pattern.slots ?? []).map((item) => item.id));

    check(source, "constructionType", merged.constructionTypes, [pattern.constructionType]);
    check(source, "tags", merged.tags, pattern.tags ?? []);
    check(source, "naturalnessTags", merged.naturalnessTags, pattern.naturalnessTags ?? []);

    for (const item of pattern.slots ?? []) {
        const slotSource = `${source} · slot ${item.id}`;

        if (item.kind !== "literal") {
            check(slotSource, "category", merged.categories, [item.category]);
            check(slotSource, "role", merged.roles, [item.role]);
        }

        check(slotSource, "allowedTags", merged.tags, item.allowedTags ?? []);
        check(slotSource, "blockedTags", merged.tags, item.blockedTags ?? []);
        check(slotSource, "allowedMorphemeIds", merged.morphemeIds, item.allowedMorphemeIds ?? []);
        check(slotSource, "fallbackMorphemeId", merged.morphemeIds, [item.fallbackMorphemeId]);
        check(slotSource, "alterationDefinitionIds", merged.alterationIds, item.alterationDefinitionIds ?? []);
        check(slotSource, "linkedSlotId", siblingIds, [item.linkedSlotId]);
        check(slotSource, "requiresSlotId", siblingIds, [item.requiresSlotId]);
        check(slotSource, "excludedBySlotId", siblingIds, [item.excludedBySlotId]);
    }
}

for (const profile of incoming.generationProfiles ?? []) {
    const existing = new Set((current.generationProfiles ?? []).map((item) => item.id));

    if (existing.has(profile.id)) continue;

    const source = `profile ${profile.id}`;

    check(source, "preferredPatternTags", merged.tags, profile.preferredPatternTags ?? []);
    check(source, "blockedPatternTags", merged.tags, profile.blockedPatternTags ?? []);
    check(source, "preferredTags", merged.tags, profile.preferredTags ?? []);
    check(source, "blockedTags", merged.tags, profile.blockedTags ?? []);
    check(source, "preferredConstructionTypes", merged.constructionTypes, profile.preferredConstructionTypes ?? []);
    check(source, "blockedConstructionTypes", merged.constructionTypes, profile.blockedConstructionTypes ?? []);
    check(source, "preferredNaturalnessTags", merged.naturalnessTags, profile.preferredNaturalnessTags ?? []);
    check(source, "blockedNaturalnessTags", merged.naturalnessTags, profile.blockedNaturalnessTags ?? []);
}

console.log(`\n  ${addedTotal} item(s) would be added, ${skippedTotal} skipped.`);

if (dangling.length === 0) {
    console.log("  Every reference resolves against the config as it will be after the merge.\n");
} else {
    console.log(`\n  ${dangling.length} dangling reference(s):`);

    for (const line of dangling) {
        console.log(`    ${line}`);
    }

    console.log("");
}

if (addedTotal === 0) {
    console.log(
        "  Nothing to add - every id in this file already exists. If the file is a FIX for an\n" +
        "  existing record, delete that record in the editor first: the merge skips ids it\n" +
        "  already holds rather than overwriting them.\n"
    );
}

if (dangling.length > 0 || addedTotal === 0) {
    process.exit(1);
}
