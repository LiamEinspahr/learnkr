/* Which patterns actually respond to a speech-level roll, and which have their register baked in?

A report, not a test. Generation profiles are the reason it exists: a profile that rolls
speechLevel:casual and then selects a pattern whose only ending is 거든요 produces 나는 피곤하거든요,
which mixes registers inside one sentence. You cannot tell which patterns those are by reading
their tags - it depends on the alteration definitions their predicate slot lists - so this asks
the engine instead.

Method: generate each pattern under casual, polite and formal, with every slot pinned to its
fallback so the only thing varying is the roll, and read the register off the surface form.

  ends in 니다            formal
  ends in 요              polite
  anything else           casual

A pattern whose answer changes with the roll is register-flexible and safe in any profile. One
whose answer is the same three times has its register fixed by the definition, and belongs only in
a profile that rolls the matching level. A pattern that renders the dictionary form on some roll is
tense-restricted and is reported separately.

Usage:
  npm run engine:audit:register
*/

import liveConfigRaw from "../../../engine-config-live-2026-09-22.json?raw";
import coveragePatternsRaw from "../../../coverage-patterns.json?raw";
import fixedPatternsRaw from "../../../fixed-patterns.json?raw";
import alterationFixesRaw from "../../../alteration-fixes.json?raw";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../cycle/engine-renderer/EngineRenderer";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineConstructionType } from "../structure/engine-pattern/EngineConstructionType";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";
import type { EngineVariantSelection } from "../structure/engine-variant/EngineVariant";

type PatternData = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant: Record<string, string>;
    slots: Array<EngineSlotInput & { id: string }>;
    isEnabled: boolean;
    tags: string[];
    notes: string;
    naturalnessTags: string[];
};

const live = JSON.parse(liveConfigRaw) as {
    patterns: PatternData[];
    morphemes: EngineMorphemeInput[];
    alterationDefinitions: EngineAlterationDefinition[];
};
const coverage = JSON.parse(coveragePatternsRaw) as { patterns: PatternData[] };
const fixedPatterns = JSON.parse(fixedPatternsRaw) as { patterns: PatternData[] };
const fixes = JSON.parse(alterationFixesRaw) as { alterationDefinitions: EngineAlterationDefinition[] };

const patchedIds = new Set(fixes.alterationDefinitions.map((definition) => definition.id));
const definitions = [
    ...live.alterationDefinitions.filter((definition) => !patchedIds.has(definition.id)),
    ...fixes.alterationDefinitions,
];

const fixedById = new Map(fixedPatterns.patterns.map((pattern) => [pattern.id, pattern]));
const patterns = [
    ...live.patterns.map((pattern) => fixedById.get(pattern.id) ?? pattern),
    ...coverage.patterns,
];

const morphemes = live.morphemes.map((input) => new EngineMorpheme(input));
const orchestrator = new EngineOrchestrator("patternRegisterAudit", "");
const renderer = new EngineRenderer("patternRegisterAudit", "");

function render(data: PatternData, variants: EngineVariantSelection): string {
    const pattern = new EnginePattern(
        data.id,
        data.constructionType as EngineConstructionType,
        data.koreanTemplate,
        data.englishTemplate,
        data.slots.map((item) => new EngineSlot(item)),
        data.isEnabled,
        data.tags,
        data.notes,
        data.naturalnessTags,
        data.englishTemplatesByVariant
    );

    const locked: Record<string, string> = {};

    for (const item of data.slots) {
        if (item.kind === "literal") continue;
        if (item.fallbackMorphemeId === null || item.fallbackMorphemeId === undefined) continue;

        locked[item.id] = item.fallbackMorphemeId;
    }

    const resolved = orchestrator.resolvePattern(pattern, morphemes, definitions, locked, null, variants);

    return renderer.renderTemplate(pattern.getKoreanTemplate(), resolved.koreanSlotValues);
}

/* Trailing punctuation would hide the ending, and 요? is still polite. 죠 is 지요 contracted, so it
is polite even though the 요 is no longer a separate syllable - the same goes for 쥬 and for the
잖 of 잖아요, which is caught by the 요 test. */
function registerOf(korean: string): string {
    const text = korean.replace(/[?!.…]+$/u, "").trim();

    if (text.endsWith("니다")) return "formal";
    if (text.endsWith("요") || text.endsWith("죠")) return "polite";

    return "casual";
}

/* A bare dictionary form means the roll reached no ending, so it says nothing about register and
has to be excluded before classifying. Detected as in coveragePatternsTest: trailing 다, not 니다. */
function isBare(korean: string): boolean {
    const text = korean.replace(/[?!.…]+$/u, "").trim();

    return text.endsWith("다") && !text.endsWith("니다");
}

const LEVELS = ["casual", "polite", "formal"];
const TENSE_NAMES = ["present", "past", "future"];

type Row = {
    id: string;
    tags: string[];
    constructionType: string;
    flexible: boolean;
    fixedAt: string;
    bareTenses: string[];
    sample: string;
};

const rows: Row[] = [];

for (const data of patterns) {
    /* All nine rolls, not three: a pattern can be bare in one tense and perfectly register-
    flexible in another, which is exactly what nearlyDidIt does. */
    const emitted = new Set<string>();
    const bareTenses: string[] = [];
    let sample = "";

    for (const tense of TENSE_NAMES) {
        let bareAtEveryLevel = true;

        for (const speechLevel of LEVELS) {
            const korean = render(data, { speechLevel, tense });

            if (isBare(korean)) continue;

            bareAtEveryLevel = false;
            emitted.add(registerOf(korean));

            if (sample === "" && speechLevel === "polite" && tense === "present") {
                sample = korean;
            }
        }

        if (bareAtEveryLevel) {
            bareTenses.push(tense);
        }
    }

    if (sample === "") {
        sample = render(data, { speechLevel: "polite", tense: "past" });
    }

    rows.push({
        id: data.id,
        tags: data.tags,
        constructionType: data.constructionType,
        flexible: emitted.size > 1,
        fixedAt: emitted.size === 1 ? [...emitted][0] : "",
        bareTenses,
        sample,
    });
}

console.log(`\n////////////Register response across ${rows.length} patterns/////////////`);

const flexible = rows.filter((row) => row.flexible);
const fixed = rows.filter((row) => !row.flexible);

console.log(`\n  ${flexible.length} register-flexible, ${fixed.length} register-fixed.\n`);

for (const level of ["polite", "casual", "formal"]) {
    const group = fixed.filter((row) => row.fixedAt === level);

    if (group.length === 0) continue;

    console.log(`  FIXED AT ${level.toUpperCase()} (${group.length}) - only safe in a profile rolling ${level}`);

    for (const row of group) {
        console.log(`      ${row.id.padEnd(28)} ${row.sample.padEnd(30)} tags=${JSON.stringify(row.tags)}`);
    }

    console.log("");
}

const bare = rows.filter((row) => row.bareTenses.length > 0);

if (bare.length > 0) {
    console.log(`  TENSE-RESTRICTED (${bare.length}) - renders the dictionary form on some roll`);

    for (const row of bare) {
        console.log(`      ${row.id.padEnd(28)} bare on ${row.bareTenses.join(", ")}  tags=${JSON.stringify(row.tags)}`);
    }

    console.log("");
}

console.log(`  UNTAGGED (${rows.filter((row) => row.tags.length === 0).length}) - invisible to any profile that names preferred tags`);

for (const row of rows.filter((item) => item.tags.length === 0)) {
    console.log(`      ${row.id.padEnd(28)} ${row.constructionType.padEnd(16)} ${row.sample}`);
}

console.log("");

const tagCounts = new Map<string, number>();

for (const row of rows) {
    for (const tag of row.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
}

console.log("  TAG USAGE");

for (const [tag, count] of [...tagCounts].sort((first, second) => second[1] - first[1])) {
    console.log(`      ${tag.padEnd(28)} ${count}`);
}

console.log("");

const typeCounts = new Map<string, number>();

for (const row of rows) {
    typeCounts.set(row.constructionType, (typeCounts.get(row.constructionType) ?? 0) + 1);
}

console.log("  CONSTRUCTION TYPES");

for (const [type, count] of [...typeCounts].sort((first, second) => second[1] - first[1])) {
    console.log(`      ${type.padEnd(28)} ${count}`);
}

console.log("");
