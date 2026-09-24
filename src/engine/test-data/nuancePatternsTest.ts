/* Checks nuance-patterns.json before it replaces every live pattern.

That file is a full redeclaration, so a slip in it is not confined to the patterns that changed:
it lands in all 110 at once. This runs the whole set through the real engine.

  - structure: every template placeholder has a slot, every slot reference points at a slot
    declared above it (the engine resolves top to bottom), every named morpheme, definition and
    tag exists, and every pattern carries a learner note;
  - unpinned generation on four rolls: nothing incomplete, nothing empty, no predicate left in
    dictionary form, and no slot with differentFromSlotId ever repeating its partner;
  - the subject fixes: modifierPastVerb and clauseWhileOtherSubject never say 저는/나는, and the
    register filter picks 제가 on polite rolls and 내가 on casual ones;
  - breadth: each renamed connector pattern is generated before and after, and the number of
    distinct sentences is printed side by side, since widening them was the point;
  - every generation profile, through EngineGenerator, the path the app takes.

The morphemes are the 2026-09-22 export plus this file's own, plus the two words added in the app
after that export was taken (내 and 하다), copied from the 2026-09-24 export. */

import liveConfigRaw from "../../../engine-config-live-2026-09-22.json?raw";
import nuancePatternsRaw from "../../../nuance-patterns.json?raw";
import coveragePatternsRaw from "../../../coverage-patterns.json?raw";
import alterationFixesRaw from "../../../alteration-fixes.json?raw";
import generationProfilesRaw from "../../../generation-profiles.json?raw";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../cycle/engine-renderer/EngineRenderer";
import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { EngineStructure } from "../structure/EngineStructure";
import { EngineGenerationProfile } from "../structure/engine-generation-profile/EngineGenerationProfile";
import { doesProfileAllowPattern } from "../structure/engine-generation-profile/EngineGenerationProfileFilter";
import type { EngineConstructionType } from "../structure/engine-pattern/EngineConstructionType";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";
import type { EngineVariantSelection } from "../structure/engine-variant/EngineVariant";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineGenerationProfileInput } from "../structure/engine-generation-profile/EngineGenerationProfileFields";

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
    naturalnessTags: string[];
    configLists: { tags: string[] };
};

const nuance = JSON.parse(nuancePatternsRaw) as {
    patterns: PatternData[];
    morphemes: EngineMorphemeInput[];
};

const coverage = JSON.parse(coveragePatternsRaw) as {
    patterns: PatternData[];
    configLists: { tags: string[] };
};

const fixes = JSON.parse(alterationFixesRaw) as { alterationDefinitions: EngineAlterationDefinition[] };
const profileInputs = (JSON.parse(generationProfilesRaw) as {
    generationProfiles: EngineGenerationProfileInput[];
}).generationProfiles;

/* Added in the app after the 09-22 export; copied from the 09-24 one. */
const addedInApp: EngineMorphemeInput[] = [
    { id: "I_possessive", korean: "내", english: "I", category: "Person", tags: ["I", "possessive"], naturalnessTags: ["common_spoken", "learner_friendly"], isEnabled: true, formalities: ["casual"], notes: "" },
    { id: "verb_toDo", korean: "하다", english: "do", category: "Action", tags: ["hada_verb", "verb_toDo"], naturalnessTags: [], isEnabled: true, formalities: [], notes: "" },
];

const patchedIds = new Set(fixes.alterationDefinitions.map((definition) => definition.id));
const definitions: EngineAlterationDefinition[] = [
    ...live.alterationDefinitions.filter((definition) => !patchedIds.has(definition.id)),
    ...fixes.alterationDefinitions,
];
const definitionIds = new Set(definitions.map((definition) => definition.id));

/* The import cannot overwrite a morpheme, so this is the state after the manual 제 fix and the
import of the six new verbs. */
const importedIds = new Set(nuance.morphemes.map((input) => input.id));
const morphemeInputs = [
    ...live.morphemes.filter((input) => !importedIds.has(input.id)),
    ...addedInApp,
    ...nuance.morphemes,
];
const morphemes = morphemeInputs.map((input) => new EngineMorpheme(input));
const morphemeIds = new Set(morphemeInputs.map((input) => input.id));

/* The pre-change lexicon, for the before half of the breadth comparison. */
const oldMorphemes = [...live.morphemes, ...addedInApp].map((input) => new EngineMorpheme(input));

/* possessive arrived with 내 and 제, after the 09-22 export; the 09-24 one lists it. */
const knownTags = new Set([...live.configLists.tags, ...coverage.configLists.tags, "possessive"]);

const orchestrator = new EngineOrchestrator("nuancePatternsTest", "");
const renderer = new EngineRenderer("nuancePatternsTest", "");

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

function generate(
    data: PatternData,
    variants: EngineVariantSelection,
    lexicon: EngineMorpheme[] = morphemes
): { korean: string; english: string; complete: boolean; slotKorean: Record<string, string>; ids: Record<string, string> } {
    const pattern = buildPattern(data);
    const resolved = orchestrator.resolvePattern(pattern, lexicon, definitions, {}, null, variants);
    const rendered = renderer.renderPattern(
        pattern.getKoreanTemplate(),
        pattern.getEnglishTemplateForVariants(variants),
        resolved.koreanSlotValues,
        resolved.englishSlotValues
    );

    return {
        ...rendered,
        complete: resolved.isComplete,
        slotKorean: resolved.koreanSlotValues,
        ids: resolved.resolvedSlotMorphemeIds,
    };
}

/* ------------------------------------------------------------------ structure */

printSection("Structure");

const seenIds = new Set<string>();

for (const pattern of nuance.patterns) {
    expect(`${pattern.id} appears twice`, !seenIds.has(pattern.id));
    seenIds.add(pattern.id);

    for (const tag of pattern.tags) {
        expect(`${pattern.id} has an unknown pattern tag "${tag}"`, knownTags.has(tag));
    }

    const positionBySlotId = new Map(pattern.slots.map((item, index) => [item.id, index]));
    const templates = [pattern.koreanTemplate, pattern.englishTemplate, ...Object.values(pattern.englishTemplatesByVariant)];

    for (const template of templates) {
        for (const match of template.matchAll(/\{([^}]+)\}/g)) {
            expect(`${pattern.id} names {${match[1]}} but has no such slot`, positionBySlotId.has(match[1]));
        }
    }

    expect(
        `${pattern.id} carries no learner note on any slot`,
        pattern.slots.some((item) => (item.learnerNote ?? "").trim() !== "")
    );

    pattern.slots.forEach((item, index) => {
        const where = `${pattern.id}.${item.id}`;

        for (const field of ["linkedSlotId", "requiresSlotId", "excludedBySlotId", "differentFromSlotId"] as const) {
            const referenced = item[field];

            if (referenced === null || referenced === undefined) continue;

            const position = positionBySlotId.get(referenced);

            expect(`${where}.${field} names missing slot ${referenced}`, position !== undefined);
            expect(`${where}.${field} names ${referenced}, which resolves after it`, position === undefined || position < index);
        }

        for (const id of [...(item.allowedMorphemeIds ?? []), item.fallbackMorphemeId ?? null]) {
            if (id === null || id === "") continue;
            expect(`${where} names unknown morpheme ${id}`, morphemeIds.has(id));
        }

        for (const id of item.alterationDefinitionIds ?? []) {
            expect(`${where} names unknown definition ${id}`, definitionIds.has(id));
        }

        for (const tag of [...(item.allowedTags ?? []), ...(item.blockedTags ?? [])]) {
            expect(`${where} names unknown tag ${tag}`, knownTags.has(tag));
        }
    });
}

for (const input of nuance.morphemes) {
    for (const tag of input.tags ?? []) {
        expect(`morpheme ${input.id} has unknown tag ${tag}`, knownTags.has(tag));
    }
}

console.log(`${nuance.patterns.length} patterns, ${nuance.morphemes.length} morphemes checked.`);

/* ------------------------------------------------------------------ unpinned generation */

printSection("Unpinned generation");

const ROLLS: EngineVariantSelection[] = [
    { speechLevel: "polite", tense: "present" },
    { speechLevel: "polite", tense: "past" },
    { speechLevel: "formal", tense: "future" },
    { speechLevel: "casual", tense: "present" },
];

/* nearlyDidIt lists only the three past endings: 뻔하다 is past by nature. */
const PAST_ONLY = new Set(["nearlyDidIt.activity"]);
const RUNS_PER_ROLL = 40;
let generatedCount = 0;

for (const data of nuance.patterns) {
    for (const variants of ROLLS) {
        for (let run = 0; run < RUNS_PER_ROLL; run += 1) {
            const out = generate(data, variants);

            generatedCount += 1;

            if (!out.complete || out.korean.trim() === "") {
                fail(`${data.id} came back ${out.complete ? "empty" : "incomplete"}: ${out.korean}`);
                continue;
            }

            /* 내 and 제 carry the I tag, so a subject slot that forgot to block them says 내는. */
            checkCount += 1;

            if (/(^|\s)(내|제)(는|은)\s/.test(out.korean)) {
                fail(`${data.id} topic-marked a possessive pronoun: ${out.korean}`);
            }

            for (const item of data.slots) {
                if (item.kind === "literal") continue;

                const partner = item.differentFromSlotId;

                if (partner !== null && partner !== undefined && out.ids[item.id] !== undefined) {
                    checkCount += 1;

                    if (out.ids[item.id] === out.ids[partner]) {
                        fail(`${data.id}.${item.id} repeated ${partner}: ${out.korean}`);
                    }
                }

                if (item.category !== "Action" && item.category !== "DescriptiveState") continue;
                if ((item.alterationDefinitionIds ?? []).length === 0) continue;

                const text = out.slotKorean[item.id] ?? "";

                if (!text.endsWith("다") || text.endsWith("니다")) continue;
                if (PAST_ONLY.has(`${data.id}.${item.id}`) && variants.tense !== "past") continue;

                fail(`${data.id}.${item.id} rendered the dictionary form "${text}"`);
            }
        }
    }
}

console.log(`Generated ${generatedCount} sentences.`);

/* ------------------------------------------------------------------ subject fixes */

printSection("Subject of a modifier or 동안 clause");

const structure = new EngineStructure(
    "nuancePatternsTest",
    morphemes,
    nuance.patterns.map(buildPattern),
    true,
    "",
    profileInputs.map((input) => new EngineGenerationProfile(input)),
    live.naturalnessTags
);

const generator = new EngineGenerator("nuancePatternsTest", "");

for (const patternId of ["modifierPastVerb", "clauseWhileOtherSubject"]) {
    const firstPersonSeen = { polite: new Set<string>(), casual: new Set<string>() };

    for (const profileId of ["polite", "casual"] as const) {
        for (let run = 0; run < 150; run += 1) {
            const output = generator.generateFromPatternId(structure, patternId, definitions, {}, profileId);

            if (output === null) {
                fail(`${patternId} produced nothing under ${profileId}`);
                continue;
            }

            const korean = output.getKorean();

            expect(`${patternId} used a topic-marked subject: ${korean}`, !/(^|\s)(저는|나는)/.test(korean));
            expect(`${patternId} was incomplete under ${profileId}: ${korean}`, output.getIsComplete());

            for (const form of ["제가", "내가"]) {
                if (korean.startsWith(form)) firstPersonSeen[profileId].add(form);
            }
        }
    }

    expect(`${patternId} never said 제가 under polite`, firstPersonSeen.polite.has("제가"));
    expect(`${patternId} said 내가 under polite`, !firstPersonSeen.polite.has("내가"));
    expect(`${patternId} never said 내가 under casual`, firstPersonSeen.casual.has("내가"));
    expect(`${patternId} said 제가 under casual`, !firstPersonSeen.casual.has("제가"));

    console.log(`${patternId}: polite ${[...firstPersonSeen.polite].join("/")}, casual ${[...firstPersonSeen.casual].join("/")}`);
}

/* ------------------------------------------------------------------ breadth */

printSection("Distinct sentences, before and after");

/* Same roll, same run count, old pattern on the old lexicon against new pattern on the new one.
The counts are of distinct Korean strings, so they measure what a learner would actually see. */
const OLD_IDS: Record<string, string> = {
    clauseAnd: "andTwoClause",
    clauseIf: "ifTiredThenRest",
    clauseIfYouWantTo: "intentThenPractice",
    clauseEvenIf: "evenIfTiredExercise",
    clauseBecause: "becauseTiredSleep",
    clauseBefore: "beforeSleepingClean",
    clauseAfter: "afterExercisingSleep",
    clauseWhen: "whenExercisingHappy",
    clauseAsSoonAs: "assoonasHomeSleep",
    clauseWhileSameSubject: "whileCookingPlay",
    clauseWhileOtherSubject: "whileICookedFriendPlayed",
    clauseSwitchTo: "interruptedActivity",
    clauseTimeSince: "sinceIStartedYears",
    clauseKeptDoing: "realizedWhileDoing",
    modifierPastVerb: "atePastMadeFood",
};

const oldById = new Map([...live.patterns, ...coverage.patterns].map((data) => [data.id, data]));
const newById = new Map(nuance.patterns.map((data) => [data.id, data]));
const BREADTH_RUNS = 600;
const breadthRoll: EngineVariantSelection = { speechLevel: "polite", tense: "past" };

function distinctSentences(data: PatternData, lexicon: EngineMorpheme[]): number {
    const seen = new Set<string>();

    for (let run = 0; run < BREADTH_RUNS; run += 1) {
        seen.add(generate(data, breadthRoll, lexicon).korean);
    }

    return seen.size;
}

for (const [newId, oldId] of Object.entries(OLD_IDS)) {
    const before = oldById.get(oldId);
    const after = newById.get(newId);

    if (before === undefined || after === undefined) {
        fail(`breadth: missing ${before === undefined ? oldId : newId}`);
        continue;
    }

    const beforeCount = distinctSentences(before, oldMorphemes);
    const afterCount = distinctSentences(after, morphemes);
    const samples = [0, 1].map(() => generate(after, breadthRoll).korean).join("  /  ");

    console.log(`  ${newId.padEnd(24)} ${String(beforeCount).padStart(4)} -> ${String(afterCount).padStart(4)}   (was ${oldId})   ${samples}`);
}

/* ------------------------------------------------------------------ profiles */

printSection("Generation under every profile");

for (const profile of structure.getGenerationProfiles()) {
    const admitted = nuance.patterns.filter((data) => doesProfileAllowPattern(profile, buildPattern(data)));

    for (const data of admitted) {
        for (let run = 0; run < 8; run += 1) {
            const output = generator.generateFromPatternId(structure, data.id, definitions, {}, profile.getId());

            checkCount += 1;

            if (output === null || output.getKorean().trim() === "" || !output.getIsComplete()) {
                fail(`${data.id} failed under profile ${profile.getId()}: ${output?.getKorean() ?? "(nothing)"}`);
            }
        }
    }

    console.log(`  ${profile.getId().padEnd(22)} admits ${admitted.length} patterns`);
}

/* ------------------------------------------------------------------ */

printSection("Result");

console.log(`Ran ${checkCount} checks.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} nuance-pattern check(s) failed.`);
}

console.log("All nuance-pattern checks passed.");
