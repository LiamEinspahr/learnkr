/* Checks coverage-patterns.json before it is imported.

The file exists to make every alteration definition reachable, so the first thing checked is that
claim: every definition in the live config fires somewhere across the 44 existing patterns, the 10
rewritten ones and the 66 new ones. "Fires" is stricter than "is listed" - a definition sharing a
variant-group key with an earlier one in the same slot is listed but dead, which is how
predictionGuessBase sat inside hedgedOpinion doing nothing.

Then three lints that catch the failure modes these patterns are most exposed to:

  - two definitions on one slot claiming the same group key, so only the first can fire;
  - a slot listing SOME of the nine speechLevel x tense endings, which renders the verb in
    dictionary form on the rolls it does not cover;
  - a slot whose morpheme pool is empty, which silently falls through to the fallback.

Then the generator itself. Every pattern is rendered with each slot pinned to its fallback and
compared against CoverageExpectations, which is a frozen snapshot that was read by hand - so what
is asserted here is Korean someone checked, not Korean the code happened to produce. After that
each pattern is generated 60 times per roll unpinned, which is what exercises the pools: nothing
may come back incomplete, and no predicate may come back still ending in 다.

coverage-patterns.json depends on the patched quotedNounStatement in alteration-fixes.json, so the
definition list here is the live one with that single definition replaced. */

import liveConfigRaw from "../../../engine-config-live-2026-09-22.json?raw";
import coveragePatternsRaw from "../../../coverage-patterns.json?raw";
import fixedPatternsRaw from "../../../fixed-patterns.json?raw";
import alterationFixesRaw from "../../../alteration-fixes.json?raw";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../cycle/engine-renderer/EngineRenderer";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { getEligibleMorphemesForSlot } from "../structure/engine-slot/EngineSlotEligibility";
import { getDefinitionGroups } from "../structure/engine-variant/EngineVariant";
import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineGenerationProfile } from "../structure/engine-generation-profile/EngineGenerationProfile";
import { doesProfileAllowPattern } from "../structure/engine-generation-profile/EngineGenerationProfileFilter";
import { EngineStructure } from "../structure/EngineStructure";
import type { EngineGenerationProfileInput } from "../structure/engine-generation-profile/EngineGenerationProfileFields";
import { coverageExpectations } from "./CoverageExpectations";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineConstructionType } from "../structure/engine-pattern/EngineConstructionType";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";
import type { EngineVariantSelection } from "../structure/engine-variant/EngineVariant";

let failureCount = 0;
let checkCount = 0;

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

function fail(message: string): void {
    failureCount += 1;
    console.log(`  FAIL  ${message}`);
}

function expect(label: string, condition: boolean): void {
    checkCount += 1;

    if (!condition) {
        fail(label);
    }
}

function expectEqual(label: string, actual: string, wanted: string): void {
    checkCount += 1;

    if (actual !== wanted) {
        fail(`${label}: expected "${wanted}", got "${actual}"`);
    }
}

type SlotData = EngineSlotInput & { id: string };

type PatternData = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant: Record<string, string>;
    slots: SlotData[];
    isEnabled: boolean;
    tags: string[];
    notes: string;
    naturalnessTags: string[];
};

const live = JSON.parse(liveConfigRaw) as {
    patterns: PatternData[];
    morphemes: EngineMorphemeInput[];
    alterationDefinitions: EngineAlterationDefinition[];
    generationProfiles: EngineGenerationProfileInput[];
    naturalnessTags: string[];
    configLists: {
        constructionTypes: string[];
        morphemeCategories: string[];
        slotRoles: string[];
        tags: string[];
    };
};

const coverage = JSON.parse(coveragePatternsRaw) as {
    patterns: PatternData[];
    configLists: { tags: string[] };
};

const fixedPatterns = JSON.parse(fixedPatternsRaw) as { patterns: PatternData[] };
const fixes = JSON.parse(alterationFixesRaw) as { alterationDefinitions: EngineAlterationDefinition[] };

/* The live config with the patched definition swapped in, which is the state the engine is in
after both transfer files have been imported. */
const patchedIds = new Set(fixes.alterationDefinitions.map((definition) => definition.id));
const definitions: EngineAlterationDefinition[] = [
    ...live.alterationDefinitions.filter((definition) => !patchedIds.has(definition.id)),
    ...fixes.alterationDefinitions,
];

const definitionsById = new Map(definitions.map((definition) => [definition.id, definition]));
const morphemes = live.morphemes.map((input) => new EngineMorpheme(input));
const morphemeIds = new Set(live.morphemes.map((input) => input.id));

/* configLists.tags is additive on import, so the tags this file introduces count as known. */
const knownTags = new Set([...live.configLists.tags, ...coverage.configLists.tags]);
const knownCategories = new Set(live.configLists.morphemeCategories);
const knownRoles = new Set(live.configLists.slotRoles);
const knownConstructionTypes = new Set(live.configLists.constructionTypes);
const knownNaturalnessTags = new Set(live.naturalnessTags);

const orchestrator = new EngineOrchestrator("coveragePatternsTest", "");
const renderer = new EngineRenderer("coveragePatternsTest", "");

function buildPattern(data: PatternData): EnginePattern {
    return new EnginePattern(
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
}

function placeholdersIn(template: string): string[] {
    return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
}

function groupKey(definition: EngineAlterationDefinition): string {
    return getDefinitionGroups(definition).slice().sort().join("+");
}

const TENSE_LEVEL_KEY = "speechLevel+tense";

/* ------------------------------------------------------------------ structure */

printSection("Structure");

const liveIds = new Set(live.patterns.map((pattern) => pattern.id));
const seenIds = new Set<string>();

for (const pattern of coverage.patterns) {
    expect(`${pattern.id} collides with a live pattern id`, !liveIds.has(pattern.id));
    expect(`${pattern.id} appears twice in coverage-patterns.json`, !seenIds.has(pattern.id));
    seenIds.add(pattern.id);

    expect(
        `${pattern.id} has an unknown constructionType "${pattern.constructionType}"`,
        knownConstructionTypes.has(pattern.constructionType)
    );

    for (const tag of pattern.tags) {
        expect(`${pattern.id} has an unknown pattern tag "${tag}"`, knownTags.has(tag));
    }

    for (const tag of pattern.naturalnessTags) {
        expect(`${pattern.id} has an unknown naturalness tag "${tag}"`, knownNaturalnessTags.has(tag));
    }

    const slotIds = new Set(pattern.slots.map((item) => item.id));
    const templates = [pattern.koreanTemplate, ...Object.values(pattern.englishTemplatesByVariant), pattern.englishTemplate];

    for (const template of templates) {
        const opens = (template.match(/\{/g) ?? []).length;
        const closes = (template.match(/\}/g) ?? []).length;

        expect(`${pattern.id} has unbalanced braces in "${template}"`, opens === closes);

        for (const placeholder of placeholdersIn(template)) {
            expect(
                `${pattern.id} names {${placeholder}} in a template but has no such slot`,
                slotIds.has(placeholder)
            );
        }
    }

    /* Every slot has to be rendered by something, or it resolves a morpheme nobody sees. */
    for (const item of pattern.slots) {
        const named = templates.some((template) => placeholdersIn(template).includes(item.id));

        expect(`${pattern.id}.${item.id} is never named by any template`, named);
    }

    for (const item of pattern.slots) {
        const where = `${pattern.id}.${item.id}`;

        for (const [field, target] of [
            ["linkedSlotId", item.linkedSlotId],
            ["requiresSlotId", item.requiresSlotId],
            ["excludedBySlotId", item.excludedBySlotId],
        ] as Array<[string, string | null | undefined]>) {
            if (target === null || target === undefined) continue;

            expect(`${where}.${field} points at "${target}", which is not a sibling slot`, slotIds.has(target));
        }

        for (const id of item.alterationDefinitionIds ?? []) {
            expect(`${where} names unknown alteration "${id}"`, definitionsById.has(id));
        }

        for (const id of item.allowedMorphemeIds ?? []) {
            expect(`${where} names unknown morpheme "${id}"`, morphemeIds.has(id));
        }

        if (item.fallbackMorphemeId !== null && item.fallbackMorphemeId !== undefined) {
            expect(
                `${where} falls back to unknown morpheme "${item.fallbackMorphemeId}"`,
                morphemeIds.has(item.fallbackMorphemeId)
            );
        }

        for (const tag of [...(item.allowedTags ?? []), ...(item.blockedTags ?? [])]) {
            expect(`${where} names unknown tag "${tag}"`, knownTags.has(tag));
        }

        if (item.kind === "literal") {
            expect(`${where} is a literal carrying no text`, (item.literalKorean ?? "") !== "" || (item.literalEnglish ?? "") !== "");
            continue;
        }

        expect(`${where} has an unknown category "${item.category}"`, knownCategories.has(item.category ?? ""));
        expect(`${where} has an unknown role "${item.role}"`, knownRoles.has(item.role ?? ""));
        expect(`${where} has no fallback morpheme`, item.fallbackMorphemeId !== null && item.fallbackMorphemeId !== undefined);
    }

    /* A slot ordering rule the engine enforces silently: linkedSlotId and requiresSlotId resolve
    against slots that have ALREADY resolved, so a forward reference fails closed and drops the
    slot. inOrderToMeetPerson's location particle is the live example of getting this wrong. */
    const order = pattern.slots.map((item) => item.id);

    for (const [index, item] of pattern.slots.entries()) {
        for (const [field, target] of [
            ["linkedSlotId", item.linkedSlotId],
            ["requiresSlotId", item.requiresSlotId],
            ["excludedBySlotId", item.excludedBySlotId],
        ] as Array<[string, string | null | undefined]>) {
            if (target === null || target === undefined) continue;

            expect(
                `${pattern.id}.${item.id}.${field} points forward at "${target}", which resolves later and so always fails`,
                order.indexOf(target) < index
            );
        }
    }
}

console.log(`Resolved every reference in ${coverage.patterns.length} patterns.`);

/* ------------------------------------------------------------------ group collisions */

printSection("Alteration group collisions");

for (const pattern of coverage.patterns) {
    for (const item of pattern.slots) {
        const seenKeys = new Map<string, string>();

        for (const id of item.alterationDefinitionIds ?? []) {
            const definition = definitionsById.get(id);

            if (definition === undefined) continue;

            const key = groupKey(definition);

            /* The one intended collision: nine definitions, one per roll. */
            if (key === "" || key === TENSE_LEVEL_KEY) continue;

            checkCount += 1;

            const previous = seenKeys.get(key);

            if (previous !== undefined) {
                fail(
                    `${pattern.id}.${item.id}: "${id}" and "${previous}" both claim group "${key}" - ` +
                    `only the first can ever fire`
                );
            } else {
                seenKeys.set(key, id);
            }
        }
    }
}

console.log("No slot lists two definitions that would shadow each other.");

/* ------------------------------------------------------------------ ending completeness */

printSection("Ending completeness");

/* A slot that lists only SOME of the nine leaves the predicate in dictionary form on every roll
it does not cover. Being deliberate about that is fine; being accidental about it is the bug this
catches, so the exceptions are named rather than inferred. */
const DELIBERATELY_PARTIAL: Record<string, string> = {
    "nearlyDidIt.activity": "past only: -(으)ㄹ 뻔했다 has no present or future. Drill under pastRecall or nearMissPast.",
};

for (const pattern of coverage.patterns) {
    for (const item of pattern.slots) {
        const ids = item.alterationDefinitionIds ?? [];

        if (ids.length === 0) continue;

        const tensed = ids.filter((id) => {
            const definition = definitionsById.get(id);

            return definition !== undefined && groupKey(definition) === TENSE_LEVEL_KEY;
        });

        const where = `${pattern.id}.${item.id}`;
        const note = DELIBERATELY_PARTIAL[where];

        if (tensed.length === 0 || tensed.length === 9) {
            expect(`${where} is listed as deliberately partial but carries a complete ending set`, note === undefined);
            continue;
        }

        checkCount += 1;

        if (note === undefined) {
            fail(
                `${where} lists ${tensed.length} of the nine speechLevel x tense endings, so the ` +
                `uncovered rolls render the dictionary form. Complete the set or name it in ` +
                `DELIBERATELY_PARTIAL.`
            );
        } else {
            console.log(`  partial by design  ${where} - ${note}`);
        }
    }
}

console.log("Every predicate slot either carries all nine endings, none of them, or a stated reason.");

/* ------------------------------------------------------------------ pools */

printSection("Morpheme pools");

for (const pattern of coverage.patterns) {
    for (const item of pattern.slots) {
        if (item.kind === "literal") continue;

        const pool = getEligibleMorphemesForSlot(new EngineSlot(item), morphemes);

        expect(`${pattern.id}.${item.id} has an empty morpheme pool`, pool.length > 0);
    }
}

/* The pools that exist to dodge a broken rule, printed so a widening is visible in the diff. */
const WATCHED_POOLS: Array<[string, string, number]> = [
    ["reassertedJob", "job", 9],
    ["reportedFormalQuestion", "taste", 3],
    ["reportedCommand", "verb", 2],
    ["personalPreferenceWill", "verb", 2],
    ["preferredOverOther", "other", 4],
    ["preferredOverOther", "choice", 4],
];

for (const [patternId, slotId, wanted] of WATCHED_POOLS) {
    const item = coverage.patterns
        .find((pattern) => pattern.id === patternId)
        ?.slots.find((candidate) => candidate.id === slotId);

    if (item === undefined) {
        fail(`${patternId}.${slotId} is missing`);
        continue;
    }

    const pool = getEligibleMorphemesForSlot(new EngineSlot(item), morphemes);

    console.log(`  ${patternId}.${slotId}: ${pool.map((morpheme) => morpheme.getKorean()).join(", ")}`);
    expect(`${patternId}.${slotId} pool is ${pool.length}, expected ${wanted}`, pool.length === wanted);
}

console.log("Every slot resolves to at least one morpheme.");

/* ------------------------------------------------------------------ coverage */

printSection("Definition coverage");

/* pastProgressivePolite removes 다 and appends 지고 있었어요, so 먹다 becomes 먹지고 있었어요. It is
also redundant: presentProgressiveBase + politePast already gives 먹고 있었어요. Reaching it would
need a pattern that pins speechLevel:polite and tense:past, which no pattern can express, so it is
excluded here and recommended for deletion instead. */
const KNOWN_UNREACHED = new Set(["pastProgressivePolite"]);

const fixedById = new Map(fixedPatterns.patterns.map((pattern) => [pattern.id, pattern]));
const allPatterns = [
    ...live.patterns.map((pattern) => fixedById.get(pattern.id) ?? pattern),
    ...coverage.patterns,
];

const firing = new Set<string>();
const shadowed: string[] = [];

for (const pattern of allPatterns) {
    for (const item of pattern.slots ?? []) {
        const seenKeys = new Map<string, string>();

        for (const id of item.alterationDefinitionIds ?? []) {
            const definition = definitionsById.get(id);

            if (definition === undefined) continue;

            const key = groupKey(definition);

            if (key === "" || key === TENSE_LEVEL_KEY) {
                firing.add(id);
                continue;
            }

            const previous = seenKeys.get(key);

            if (previous !== undefined) {
                shadowed.push(`${pattern.id}.${item.id}: ${id} shadowed by ${previous}`);
                continue;
            }

            seenKeys.set(key, id);
            firing.add(id);
        }
    }
}

for (const line of shadowed) {
    console.log(`  shadowed elsewhere  ${line}`);
}

for (const definition of definitions) {
    if (KNOWN_UNREACHED.has(definition.id)) {
        expect(
            `${definition.id} is listed as known-unreached but now fires somewhere - remove it from KNOWN_UNREACHED`,
            !firing.has(definition.id)
        );
        continue;
    }

    expect(`${definition.id} still fires in no pattern`, firing.has(definition.id));
}

console.log(
    `${firing.size} of ${definitions.length} definitions fire across ${allPatterns.length} patterns; ` +
    `${KNOWN_UNREACHED.size} excluded by name.`
);

/* ------------------------------------------------------------------ frozen output */

printSection("Frozen locked-slot output");

const ROLLS: Array<[keyof Omit<(typeof coverageExpectations)[number], "patternId">, EngineVariantSelection]> = [
    ["politePresent", { speechLevel: "polite", tense: "present" }],
    ["politePast", { speechLevel: "polite", tense: "past" }],
    ["formalFuture", { speechLevel: "formal", tense: "future" }],
    ["casualPresent", { speechLevel: "casual", tense: "present" }],
];

function lockToFallbacks(data: PatternData): Record<string, string> {
    const locked: Record<string, string> = {};

    for (const item of data.slots) {
        if (item.kind === "literal") continue;
        if (item.fallbackMorphemeId === null || item.fallbackMorphemeId === undefined) continue;

        locked[item.id] = item.fallbackMorphemeId;
    }

    return locked;
}

function generate(
    data: PatternData,
    variants: EngineVariantSelection,
    locked: Record<string, string>
): { korean: string; english: string; complete: boolean; slotKorean: Record<string, string> } {
    const pattern = buildPattern(data);
    const resolved = orchestrator.resolvePattern(pattern, morphemes, definitions, locked, null, variants);
    const rendered = renderer.renderPattern(
        pattern.getKoreanTemplate(),
        pattern.getEnglishTemplateForVariants(variants),
        resolved.koreanSlotValues,
        resolved.englishSlotValues
    );

    return { ...rendered, complete: resolved.isComplete, slotKorean: resolved.koreanSlotValues };
}

const expectationsById = new Map(coverageExpectations.map((entry) => [entry.patternId, entry]));

expect(
    `CoverageExpectations covers ${coverageExpectations.length} patterns but the file has ${coverage.patterns.length}`,
    coverageExpectations.length === coverage.patterns.length
);

for (const data of coverage.patterns) {
    const wanted = expectationsById.get(data.id);

    if (wanted === undefined) {
        fail(`${data.id} has no frozen expectation - regenerate CoverageExpectations and read the diff`);
        continue;
    }

    const locked = lockToFallbacks(data);

    for (const [name, variants] of ROLLS) {
        const out = generate(data, variants, locked);

        expectEqual(`${data.id} ${String(name)} korean`, out.korean, wanted[name].korean);
        expectEqual(`${data.id} ${String(name)} english`, out.english, wanted[name].english);
    }
}

console.log(`Matched ${coverage.patterns.length} patterns x ${ROLLS.length} rolls against the frozen snapshot.`);

/* ------------------------------------------------------------------ unpinned generation */

printSection("Unpinned generation");

/* A predicate that still ends in 다 is a predicate no ending reached - with one exception: the
three 합쇼체 endings all end in 니다, so 겁니다 and 습니다 are conjugated forms rather than leftovers.
Every other ending in the engine closes on 요, 어, 아, 야, 네, 군, 까 or 고, so the pair of tests
below separates "conjugated formally" from "never conjugated at all". */
const RUNS_PER_ROLL = 60;
const PARTIAL_SLOTS = new Set(Object.keys(DELIBERATELY_PARTIAL));

let generatedCount = 0;
let dictionaryFormCount = 0;

for (const data of coverage.patterns) {
    for (const [, variants] of ROLLS) {
        for (let run = 0; run < RUNS_PER_ROLL; run += 1) {
            const out = generate(data, variants, {});

            generatedCount += 1;

            if (!out.complete) {
                fail(`${data.id} generated an incomplete sentence: ${out.korean}`);
                continue;
            }

            if (out.korean.trim() === "") {
                fail(`${data.id} generated an empty sentence`);
                continue;
            }

            for (const item of data.slots) {
                if (item.kind === "literal") continue;

                /* Only predicates take endings. The comparison particle 보다 is a Particle that
                ends in 다 and is supposed to. */
                if (item.category !== "Action" && item.category !== "DescriptiveState") continue;

                const text = out.slotKorean[item.id] ?? "";

                if (text === "") continue;
                if (!text.endsWith("다") || text.endsWith("니다")) continue;
                if ((item.alterationDefinitionIds ?? []).length === 0) continue;

                if (PARTIAL_SLOTS.has(`${data.id}.${item.id}`)) {
                    dictionaryFormCount += 1;
                    continue;
                }

                fail(`${data.id}.${item.id} rendered the dictionary form "${text}" - no ending reached it`);
            }
        }
    }
}

console.log(`Generated ${generatedCount} sentences; every one complete.`);
console.log(`${dictionaryFormCount} of them left a deliberately partial slot in dictionary form.`);

/* ------------------------------------------------------------------ through the real pipeline */

printSection("Generation under every live profile");

/* Everything above drives the orchestrator directly with activeProfile null, which skips the
register filter. A profile narrows the lexicon on top of the slot's own rules - 저 suits polite and
formal, 나 only casual - so a slot whose pool survives on its own can still come up empty once a
profile is applied. This runs the same path the app runs: EngineGenerator picks the pattern,
rolls the variants and applies the profile. */
const structure = new EngineStructure(
    "coveragePatternsTest",
    morphemes,
    coverage.patterns.map(buildPattern),
    true,
    "",
    live.generationProfiles.map((input) => new EngineGenerationProfile(input)),
    live.naturalnessTags
);

const generator = new EngineGenerator("coveragePatternsTest", "");
const profileRuns = new Map<string, number>();

for (const profile of structure.getGenerationProfiles()) {
    const admitted = coverage.patterns.filter((data) =>
        doesProfileAllowPattern(profile, buildPattern(data))
    );

    profileRuns.set(profile.getId(), admitted.length);

    for (const data of admitted) {
        for (let run = 0; run < 12; run += 1) {
            const output = generator.generateFromPatternId(
                structure,
                data.id,
                definitions,
                {},
                profile.getId()
            );

            checkCount += 1;

            if (output === null) {
                fail(`${data.id} produced nothing under profile ${profile.getId()}`);
                continue;
            }

            const korean = output.getKorean();

            if (korean.trim() === "") {
                fail(`${data.id} produced an empty sentence under profile ${profile.getId()}`);
                continue;
            }

            /* A slot that found no morpheme renders nothing, which shows up as the sentence
            being shorter than the number of placeholders demands. isComplete is the engine's own
            answer to that, so read it rather than guessing from the text. */
            if (!output.getIsComplete()) {
                fail(`${data.id} was incomplete under profile ${profile.getId()}: ${korean}`);
            }
        }
    }
}

for (const [profileId, count] of profileRuns) {
    console.log(`  ${profileId.padEnd(20)} admits ${String(count).padStart(2)} of the new patterns`);
}

expect(
    "no live profile admits any of the new patterns",
    [...profileRuns.values()].some((count) => count > 0)
);

console.log("Every profile-admitted pattern generated cleanly, register filter included.");

/* ------------------------------------------------------------------ the documented limitation */

printSection("nearlyDidIt tense restriction");

const nearlyDidIt = coverage.patterns.find((pattern) => pattern.id === "nearlyDidIt");

if (nearlyDidIt === undefined) {
    fail("nearlyDidIt is missing");
} else {
    const locked = lockToFallbacks(nearlyDidIt);

    expectEqual(
        "nearlyDidIt conjugates on a past roll",
        generate(nearlyDidIt, { speechLevel: "polite", tense: "past" }, locked).korean,
        "저는 운동할 뻔했어요"
    );

    /* Asserted rather than hidden: this is the cost of the engine having no per-pattern variant
    restriction, and it should fail loudly the day one is added. */
    expectEqual(
        "nearlyDidIt still renders the dictionary form on a present roll",
        generate(nearlyDidIt, { speechLevel: "polite", tense: "present" }, locked).korean,
        "저는 운동할 뻔하다"
    );

    console.log("Past roll conjugates; present roll does not, which is the stated limitation.");
}

/* ------------------------------------------------------------------ both subject branches */

printSection("notThatJob subject branches");

const notThatJob = coverage.patterns.find((pattern) => pattern.id === "notThatJob");

if (notThatJob === undefined) {
    fail("notThatJob is missing");
} else {
    const seen = new Set<string>();

    for (let run = 0; run < 400; run += 1) {
        const out = generate(notThatJob, { speechLevel: "polite", tense: "present" }, {});

        /* Exactly one subject, every time: person_other is excludedBySlotId person_first. */
        const first = out.slotKorean["person_first"] ?? "";
        const other = out.slotKorean["person_other"] ?? "";

        expect(
            `notThatJob produced ${first === "" ? "no" : "two"} subjects: "${out.korean}"`,
            (first === "") !== (other === "")
        );

        expect(`notThatJob dropped the copula: "${out.korean}"`, out.korean.includes("아니"));

        seen.add(first === "" ? "other" : "first");
    }

    expect("notThatJob never took the 저/나 branch", seen.has("first"));
    expect("notThatJob never took the third-person branch", seen.has("other"));

    const withI = generate(
        notThatJob,
        { speechLevel: "polite", tense: "present" },
        { person_first: "IPolite", job: "job_doctor" }
    );

    expectEqual("notThatJob with 저 locked", withI.korean, "저는 의사가 아니에요");
    expect(
        `notThatJob English said "is" for a 저 subject: "${withI.english}"`,
        withI.english.startsWith("I am not")
    );

    console.log("Both branches fire, one subject each, and the English verb agrees.");
}

/* ------------------------------------------------------------------ */

printSection("Result");

console.log(`Ran ${checkCount} checks across ${coverage.patterns.length} new patterns.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} coverage-pattern check(s) failed.`);
}

console.log("All coverage-pattern checks passed.");
