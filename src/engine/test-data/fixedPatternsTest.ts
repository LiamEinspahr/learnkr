/* Checks the rewritten patterns in fixed-patterns.json before they replace live ones.

Two kinds of check. The structural pass resolves every reference a pattern makes — slot ids in
templates, requires/excludedBy/linked targets, alteration ids, morpheme ids — because a pattern
that names something absent fails silently at generation time rather than loudly here. The
behavioural pass runs the real generator on the two fixes that depend on engine semantics rather
than on data: the 날씨가 exclusion, and the person pool in inOrderToMeetPerson.

Alteration correctness is deliberately NOT re-checked here. Those definitions are verified by
newAlterationRulesTest, and nothing in this file changes one. */

import fixedPatternsRaw from "../../../fixed-patterns.json?raw";
import newAlterationRulesRaw from "../../../new-alteration-rules.json?raw";
import storedConfigRaw from "../../../engine-config-backup-2026-08-25T04-17-03-611Z.json?raw";
import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { EngineStructure } from "../structure/EngineStructure";
import { getEligibleMorphemesForSlot } from "../structure/engine-slot/EngineSlotEligibility";
import { getDefinitionGroups } from "../structure/engine-variant/EngineVariant";
import { liveAlterationDefinitionIds } from "./LiveAlterationIds";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";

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

type PatternData = {
    id: string;
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant: Record<string, string>;
    slots: Array<EngineSlotInput & { id: string }>;
    isEnabled: boolean;
    tags: string[];
    notes: string;
    naturalnessTags: string[];
    constructionType: string;
};

const fixed = JSON.parse(fixedPatternsRaw) as { patterns: PatternData[] };
const newRules = JSON.parse(newAlterationRulesRaw) as {
    alterationDefinitions: EngineAlterationDefinition[];
    morphemes: Array<{ id: string }>;
};
const stored = JSON.parse(storedConfigRaw) as {
    alterationDefinitions: EngineAlterationDefinition[];
    morphemes: EngineMorphemeInput[];
};

/* Morpheme ids the live config has but the stored backup predates. Listed so a typo in a
pattern's fallbackMorphemeId is still caught rather than waved through. */
const morphemeIdsAddedSinceBackup = [
    "particle_object", "baseVerbToMeet", "grammar_inOrderTo", "isExistence", "isntNonExistence",
    "job_doctor", "topic_film", "opinion_interesting", "softner_byAnyChance", "verb_toExercise",
    "feelTired", "feelSoSo", "verb_state_manyMuch", "teacher", "grandma",
];

const knownAlterationIds = new Set([
    ...liveAlterationDefinitionIds,
    ...newRules.alterationDefinitions.map((definition) => definition.id),
]);

const knownMorphemeIds = new Set([
    ...stored.morphemes.map((morpheme) => morpheme.id),
    ...newRules.morphemes.map((morpheme) => morpheme.id),
    ...morphemeIdsAddedSinceBackup,
]);

printSection("Structure");

for (const pattern of fixed.patterns) {
    const slotIds = new Set(pattern.slots.map((slot) => slot.id));

    /* A placeholder naming a slot that does not exist renders as literal braces in the prompt. */
    const templates = [
        pattern.koreanTemplate,
        pattern.englishTemplate,
        ...Object.values(pattern.englishTemplatesByVariant),
    ];

    for (const template of templates) {
        for (const match of template.matchAll(/\{([^}]*)\}/g)) {
            checkCount += 1;

            if (!slotIds.has(match[1])) {
                fail(`${pattern.id}: template references unknown slot {${match[1]}}`);
            }
        }

        /* An unmatched brace means a typo like {motion_verb)(ed), which never substitutes. */
        checkCount += 1;

        if ((template.match(/\{/g) ?? []).length !== (template.match(/\}/g) ?? []).length) {
            fail(`${pattern.id}: unbalanced braces in "${template}"`);
        }
    }

    for (const slot of pattern.slots) {
        const where = `${pattern.id}.${slot.id}`;

        for (const [field, value] of [
            ["linkedSlotId", slot.linkedSlotId],
            ["requiresSlotId", slot.requiresSlotId],
            ["excludedBySlotId", slot.excludedBySlotId],
        ] as Array<[string, string | null | undefined]>) {
            if (value === null || value === undefined) continue;

            checkCount += 1;

            if (!slotIds.has(value)) {
                fail(`${where}: ${field} points at unknown slot "${value}"`);
            } else if (value === slot.id) {
                fail(`${where}: ${field} points at itself`);
            }
        }

        for (const alterationId of slot.alterationDefinitionIds ?? []) {
            expect(`${where}: unknown alteration "${alterationId}"`, knownAlterationIds.has(alterationId));
        }

        for (const morphemeId of [...(slot.allowedMorphemeIds ?? []), slot.fallbackMorphemeId]) {
            if (morphemeId === null || morphemeId === undefined) continue;

            expect(`${where}: unknown morpheme "${morphemeId}"`, knownMorphemeIds.has(morphemeId));
        }

        /* A morpheme slot with no pool and no fallback can only ever come up empty. */
        if (slot.kind !== "literal") {
            checkCount += 1;

            const hasPool = (slot.allowedTags ?? []).length > 0 ||
                (slot.allowedMorphemeIds ?? []).length > 0 ||
                slot.fallbackMorphemeId !== null;

            if (!hasPool && slot.category === "") {
                fail(`${where}: morpheme slot with no category, tags, ids or fallback`);
            }
        }
    }
}

console.log(`Resolved every reference in ${fixed.patterns.length} patterns.`);

printSection("Alteration group collisions");

/* Only the first definition matching a variant-group key survives selection, so a slot listing
two definitions that claim the same key silently kills the later one. This is the hedgedOpinion
bug, generalised. */
const definitionsById = new Map<string, EngineAlterationDefinition>();

for (const definition of [...stored.alterationDefinitions, ...newRules.alterationDefinitions]) {
    definitionsById.set(definition.id, definition);
}

for (const pattern of fixed.patterns) {
    for (const slot of pattern.slots) {
        const seenKeys = new Map<string, string>();

        for (const alterationId of slot.alterationDefinitionIds ?? []) {
            const definition = definitionsById.get(alterationId);

            /* Endings this file cannot source are the speechLevel+tense set, which is the one
            collision that is intended: nine definitions, one per roll. */
            if (definition === undefined) continue;

            const groups = getDefinitionGroups(definition);

            if (groups.length === 0) continue;

            const key = groups.slice().sort().join("+");

            if (key === "speechLevel+tense" || key === "tense+speechLevel") continue;

            checkCount += 1;

            const previous = seenKeys.get(key);

            if (previous !== undefined) {
                fail(
                    `${pattern.id}.${slot.id}: "${alterationId}" and "${previous}" both claim ` +
                    `group "${key}" - only the first can ever fire`
                );
            } else {
                seenKeys.set(key, alterationId);
            }
        }
    }
}

console.log("Checked every slot for definitions that would shadow each other.");

printSection("inOrderToMeetPerson person pool");

const storedMorphemes = stored.morphemes.map((morpheme) => new EngineMorpheme(morpheme));

const personSlotData = fixed.patterns
    .find((pattern) => pattern.id === "inOrderToMeetPerson")
    ?.slots.find((slot) => slot.id === "person");

if (personSlotData === undefined) {
    fail("inOrderToMeetPerson.person is missing from the fixed patterns");
} else {
    const pool = getEligibleMorphemesForSlot(new EngineSlot(personSlotData), storedMorphemes);

    console.log(`Pool size: ${pool.length}`);
    console.log(`  ${pool.slice(0, 12).map((morpheme) => morpheme.getKorean()).join(", ")}${pool.length > 12 ? ", ..." : ""}`);

    expect("person pool is empty", pool.length > 0);

    for (const morpheme of pool) {
        for (const blocked of ["I", "job", "title"]) {
            expect(
                `person pool still admits ${morpheme.getId()} (${morpheme.getKorean()}) carrying "${blocked}"`,
                !morpheme.getTags().includes(blocked)
            );
        }
    }
}

printSection("Weather double-subject exclusion");

/* Runs the real generator. No alterations are supplied on purpose - an unknown alteration id is
skipped, so the predicate stays in dictionary form and the only thing under test is which slots
got included. That is exactly the fix. */
function buildPattern(data: PatternData): EnginePattern {
    return new EnginePattern(
        data.id,
        data.constructionType,
        data.koreanTemplate,
        data.englishTemplate,
        data.slots.map((slot) => new EngineSlot(slot)),
        data.isEnabled,
        data.tags,
        data.notes,
        data.naturalnessTags,
        data.englishTemplatesByVariant
    );
}

const weatherPatterns = fixed.patterns.filter(
    (pattern) => pattern.id === "realizationWeather" || pattern.id === "supposedWeather"
);

const structure = new EngineStructure(
    "fixedPatternsTest",
    storedMorphemes,
    weatherPatterns.map(buildPattern),
    true,
    ""
);

const generator = new EngineGenerator("fixedPatternsTest", "");

const weatherActionStems = storedMorphemes
    .filter((morpheme) => morpheme.getTags().includes("weather_happening"))
    .map((morpheme) => morpheme.getKorean().split(" ")[0]);

console.log(`Weather action subjects in play: ${weatherActionStems.join(", ")}`);

for (const pattern of weatherPatterns) {
    let actionRuns = 0;
    let stateRuns = 0;

    for (let run = 0; run < 400; run += 1) {
        const output = generator.generateFromPatternId(structure, pattern.id);

        if (output === null) {
            fail(`${pattern.id}: generated nothing`);
            break;
        }

        const korean = output.getKorean();
        const usedAction = weatherActionStems.some((stem) => korean.includes(stem));

        checkCount += 1;

        if (usedAction) {
            actionRuns += 1;

            if (korean.includes("날씨가")) {
                fail(`${pattern.id}: double subject - "${korean}"`);
                break;
            }
        } else {
            stateRuns += 1;

            if (!korean.includes("날씨가")) {
                fail(`${pattern.id}: descriptive branch lost its subject - "${korean}"`);
                break;
            }
        }
    }

    console.log(`${pattern.id}: ${actionRuns} action-branch runs, ${stateRuns} descriptive-branch runs, both well-formed`);
    expect(`${pattern.id}: never took the action branch in 400 runs`, actionRuns > 0);
    expect(`${pattern.id}: never took the descriptive branch in 400 runs`, stateRuns > 0);
}

printSection("Targeted fixes");

function patternById(id: string): PatternData {
    const pattern = fixed.patterns.find((candidate) => candidate.id === id);

    if (pattern === undefined) {
        throw new Error(`fixed-patterns.json is missing ${id}`);
    }

    return pattern;
}

function slotById(patternId: string, slotId: string): EngineSlotInput & { id: string } {
    const slot = patternById(patternId).slots.find((candidate) => candidate.id === slotId);

    if (slot === undefined) {
        throw new Error(`${patternId} is missing slot ${slotId}`);
    }

    return slot;
}

const weatherEndings = slotById("weatherHappeningStatement", "weatherHappening").alterationDefinitionIds ?? [];

for (const ending of ["formalPresent", "formalPast", "formalFuture"]) {
    expect(`weatherHappeningStatement is still missing ${ending}`, weatherEndings.includes(ending));
}

expect(
    "weatherHappeningStatement future English still reads 'it will raining'",
    patternById("weatherHappeningStatement").englishTemplatesByVariant["tense:future"] === "It will be {weatherHappening}"
);

expect(
    "honorificMotion past English still has the paren typo",
    patternById("honorificMotion").englishTemplatesByVariant["tense:past"].includes("{motion_verb}")
);

expect(
    "foodStatement.food still carries a dead alteration",
    (slotById("foodStatement", "food").alterationDefinitionIds ?? []).length === 0
);

expect(
    "hedgedOpinion still lists uncertainObservationBase",
    !(slotById("hedgedOpinion", "opinion").alterationDefinitionIds ?? []).includes("uncertainObservationBase")
);

expect(
    "hedgedOpinion lost predictionGuessBase",
    (slotById("hedgedOpinion", "opinion").alterationDefinitionIds ?? []).includes("predictionGuessBase")
);

for (const patternId of ["negatedActivity", "cannotActivity"]) {
    expect(`${patternId} is still untagged for the negationPractice profile`, patternById(patternId).tags.includes("negation"));
}

expect(
    "softenedRequest English still reads 'a umbrella'",
    patternById("softenedRequest").englishTemplate.includes("(a)")
);

for (const patternId of ["realizationWeather", "supposedWeather"]) {
    expect(
        `${patternId}.weatherSubject_lit is not excluded by weatherAction`,
        slotById(patternId, "weatherSubject_lit").excludedBySlotId === "weatherAction"
    );
}

printSection("Result");

console.log(`Ran ${checkCount} checks across ${fixed.patterns.length} rewritten patterns.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} fixed-pattern check(s) failed.`);
}

console.log("All fixed-pattern checks passed.");
