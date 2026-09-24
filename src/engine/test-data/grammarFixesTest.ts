/* Checks grammar-fixes.json against the real orchestrator, renderer and generator.

The config under test is the 2026-09-24 export with the fix file applied the way the editor's
import would apply it after the listed deletions: every record in deleteFirst is replaced and the
new definitions are appended. Three sections:

  - Pinned: each problem the grammar run reproduced, rendered again with the same locks, must now
    come out as the corrected sentence.
  - Pools: what the fixes blocked is no longer eligible.
  - Sweep: every pattern under all nine speechLevel x tense rolls, checked for the mechanical
    errors the run found (니다?, a bare 다, 저 or 나 against the ending, an honorable subject
    with a plain verb, a topic paired with an opinion that does not suit it).

Last, the generator's no-profile path: with variant groups it rolls a speech level and a tense,
and without them it rolls nothing, as before. */

import liveConfigRaw from "../../../engine-config-live-2026-09-24.json?raw";
import grammarFixesRaw from "../../../grammar-fixes.json?raw";
import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../cycle/engine-renderer/EngineRenderer";
import { EngineStructure, createDefaultVariationControl } from "../structure/EngineStructure";
import { EngineGenerationProfile } from "../structure/engine-generation-profile/EngineGenerationProfile";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { getEligibleMorphemesForSlot } from "../structure/engine-slot/EngineSlotEligibility";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";
import type { EngineVariantOptions } from "../structure/engine-variant/EngineVariant";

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

type ConfigRecords = {
    patterns: PatternData[];
    morphemes: Array<EngineMorphemeInput & { id: string }>;
    alterationDefinitions: EngineAlterationDefinition[];
};

let failureCount = 0;
let checkCount = 0;

function expect(label: string, condition: boolean): void {
    checkCount += 1;

    if (!condition) {
        failureCount += 1;
        console.log(`  FAIL  ${label}`);
    }
}

/* ------------------------------------------------ the merged config */

const live = JSON.parse(liveConfigRaw) as ConfigRecords & { variantGroups: EngineVariantOptions };
const fixes = JSON.parse(grammarFixesRaw) as ConfigRecords & {
    deleteFirst: Record<keyof ConfigRecords, string[]>;
};

function merge<RecordType extends { id: string }>(key: keyof ConfigRecords): RecordType[] {
    const deleted = new Set(fixes.deleteFirst[key] ?? []);
    const kept = (live[key] as unknown as RecordType[]).filter((record) => !deleted.has(record.id));
    const keptIds = new Set(kept.map((record) => record.id));

    /* The import skips an id that is still there, so anything modified but not listed for
    deletion would silently never arrive. */
    for (const record of fixes[key] as unknown as RecordType[]) {
        expect(`${key}: ${record.id} would be skipped on import (missing from deleteFirst)`, !keptIds.has(record.id));
    }

    return [...kept, ...(fixes[key] as unknown as RecordType[])];
}

const patternData = merge<PatternData>("patterns");
const morphemeData = merge<EngineMorphemeInput & { id: string }>("morphemes");
const definitions = merge<EngineAlterationDefinition>("alterationDefinitions");

const definitionIds = new Set(definitions.map((definition) => definition.id));
const morphemeIds = new Set(morphemeData.map((morpheme) => morpheme.id));

for (const pattern of patternData) {
    for (const slot of pattern.slots) {
        for (const definitionId of slot.alterationDefinitionIds ?? []) {
            expect(`${pattern.id}.${slot.id}: unknown alteration ${definitionId}`, definitionIds.has(definitionId));
        }
        for (const morphemeId of [...(slot.allowedMorphemeIds ?? []), slot.fallbackMorphemeId ?? null]) {
            if (morphemeId !== null) {
                expect(`${pattern.id}.${slot.id}: unknown morpheme ${morphemeId}`, morphemeIds.has(morphemeId));
            }
        }
    }
}

const morphemes = morphemeData.map((morpheme) => new EngineMorpheme(morpheme));
const morphemeById = new Map(morphemes.map((morpheme) => [morpheme.getId(), morpheme]));

function buildPattern(data: PatternData): EnginePattern {
    return new EnginePattern(
        data.id, data.constructionType, data.koreanTemplate, data.englishTemplate,
        data.slots.map((slot) => new EngineSlot(slot)), data.isEnabled, data.tags, data.notes,
        data.naturalnessTags, data.englishTemplatesByVariant
    );
}

const patterns = new Map(patternData.map((data) => [data.id, buildPattern(data)]));

function getPattern(patternId: string): EnginePattern {
    const pattern = patterns.get(patternId);

    if (pattern === undefined) {
        throw new Error(`No pattern ${patternId}`);
    }

    return pattern;
}

const orchestrator = new EngineOrchestrator("grammarFixesTest", "");
const renderer = new EngineRenderer("grammarFixesTest", "");

/* A profile that only rolls, so the formality filter runs exactly as under a real one. */
function render(pattern: EnginePattern, speechLevel: string, tense: string, locks: Record<string, string> = {}) {
    const profile = new EngineGenerationProfile({ id: "pinned", variants: { speechLevel: [speechLevel], tense: [tense] } });
    const resolved = orchestrator.resolvePattern(pattern, morphemes, definitions, locks, profile, { speechLevel, tense });
    const rendered = renderer.renderPattern(
        pattern.getKoreanTemplate(),
        pattern.getEnglishTemplateForVariants(resolved.activeVariants),
        resolved.koreanSlotValues,
        resolved.englishSlotValues
    );

    return { ...rendered, resolved };
}

/* ------------------------------------------------ pinned */

console.log("\n//////////// pinned ////////////");

const pinned: Array<[string, string, Record<string, string>, string]> = [
    ["whereIsObject", "formal/present", { object: "umbrella" }, "우산이 어디에 있습니까?"],
    ["whereIsObject", "formal/future", { object: "umbrella" }, "우산이 어디에 있을 겁니까?"],
    ["whereIsObject", "polite/present", { object: "pillow" }, "베개가 어디에 있어요?"],
    ["softenedRequest", "formal/present", { opener: "softener_excuseMe", object: "umbrella" }, "실례지만, 우산이 있습니까?"],
    ["softenedRequest", "polite/future", { opener: "softner_byAnyChance", object: "umbrella" }, "혹시 우산이 있어요?"],
    ["softenedRequest", "polite/present", { opener: "well", object: "umbrella" }, "음, 우산이 있어요?"],
    ["feelingAskingStatement", "formal/past", { person: "friend", feeling_question: "feelTired" }, "친구는 피곤했습니까?"],
    ["feelingAskingStatement", "formal/present", { person: "friend", feeling: "feelTired" }, "친구는 피곤합니다"],
    ["feelingAskingStatement", "polite/present", { person: "friend", feeling_question: "feelTired" }, "친구는 피곤해요?"],
    ["reassertedQuestion", "polite/present", { food: "gimbap", taste: "tasteSweet" }, "김밥이 다냐고요"],
    ["reassertedFeeling", "polite/present", { state: "feelTired" }, "저는 피곤하다고요"],
    ["favourFromSomeone", "polite/past", { person: "friend", food: "bibimbap" }, "친구가 비빔밥을 만들어 줬어요"],
    ["clauseKeptDoing", "polite/future", { person: "IPolite", act1: "verb_toCook", state: "opinion_interesting" }, "저는 요리하다 보면 재미있을 거예요"],
    ["clauseKeptDoing", "polite/past", { person: "IPolite", act1: "verb_toCook", state: "opinion_interesting" }, "저는 요리하다 보니까 재미있었어요"],
    ["seemsToBeOpinion", "polite/future", { topic: "topic_film", opinion: "opinion_interesting" }, "영화가 재미있는 것 같아요"],
    ["predictedOpinion", "polite/future", { topic: "topic_film", opinion: "opinion_interesting" }, "영화가 재미있을 것 같아요"],
    ["hedgedOpinion", "polite/future", { topic: "topic_film", opinion: "opinion_interesting" }, "영화가 재미있을 거라고 생각해요"],
    ["hedgedOpinion", "formal/future", { topic: "topic_studying", opinion: "opinion_easy" }, "공부가 쉬울 거라고 생각합니다"],
    ["hedgedOpinion", "polite/past", { topic: "topic_film", opinion: "opinion_interesting" }, "영화가 재미있다고 생각했어요"],
    ["hedgedOpinion", "casual/present", { topic: "topic_work", opinion: "opinion_important" }, "일이 중요하다고 생각해"],
    ["mightDoActivity", "polite/future", { person: "IPolite", activity: "verb_toExercise" }, "저는 운동할 수도 있어요"],
    ["tentativePlan", "polite/future", { person: "IPolite", activity: "verb_toExercise" }, "저는 운동하려고 해요"],
    ["nearlyDidIt", "polite/present", { person: "IPolite", activity: "sleepCasual" }, "저는 잘 뻔했어요"],
    ["nearlyDidIt", "casual/future", { person: "ICasual", activity: "sleepCasual" }, "나는 잘 뻔했어"],
    ["nearlyDidIt", "formal/present", { person: "IPolite", activity: "sleepCasual" }, "저는 잘 뻔했습니다"],
    ["clauseBut", "polite/past", { person: "IPolite", state: "feelTired", result: "verb_toExercise" }, "저는 피곤했지만 운동했어요"],
    ["clauseBut", "polite/past", { person: "IPolite", state: "weatherCold", result: "verb_toExercise" }, "저는 추웠지만 운동했어요"],
    ["clauseBut", "polite/future", { person: "IPolite", state: "feelTired", result: "verb_toExercise" }, "저는 피곤하지만 운동할 거예요"],
    ["clauseBecause", "polite/past", { person: "IPolite", state: "feelTired", activity: "sleepCasual" }, "저는 피곤했기 때문에 잤어요"],
    ["clauseBecause", "casual/past", { person: "ICasual", state: "feelSoSo", activity: "sleepCasual" }, "나는 그저 그랬기 때문에 잤어"],
    ["clauseBecause", "polite/present", { person: "IPolite", state: "feelTired", activity: "sleepCasual" }, "저는 피곤하기 때문에 자요"],
    ["counterCount", "polite/present", { noun: "powerBank", number: "three_native" }, "보조배터리가 세 개 있어요"],
    ["simpleActivity", "polite/present", { person: "myWife", activity: "verb_toExercise" }, "아내는 운동해요"],
    ["offerToHelp", "polite/present", { food: "gimbap", verb: "verb_toMake" }, "제가 김밥을 만들어 줄게요"],
    ["offerToHelp", "casual/present", { food: "gimbap", verb: "verb_toMake" }, "김밥을 만들어 줄게요"],
    ["contextTrailFeeling", "casual/present", { feeling: "feelTired" }, "피곤한데요"],
    ["contextTrailFeeling", "polite/present", { feeling: "feelTired" }, "저는 피곤한데요"],
    ["wantToEat", "polite/present", { person: "IPolite", food: "gimbap", foodVerb: "verb_toMake" }, "저는 김밥을 만들고 싶어요"],
    ["degreeState", "polite/present", { person: "IPolite", degree: "degree_jeongmal", state: "feelStressed" }, "저는 정말 스트레스를 받아요"],
];

for (const [patternId, variantKey, locks, expected] of pinned) {
    const [speechLevel, tense] = variantKey.split("/");
    const { korean, english, resolved } = render(getPattern(patternId), speechLevel, tense, locks);

    console.log(`  ${korean === expected ? "ok  " : "FAIL"}  ${korean}  |  ${english}`);
    expect(`${patternId} ${variantKey}: expected "${expected}", got "${korean}"`, korean === expected);
    expect(`${patternId} ${variantKey}: incomplete`, resolved.isComplete);
}

/* ------------------------------------------------ pools */

console.log("\n//////////// pools ////////////");

function poolOf(patternId: string, slotId: string): string[] {
    const slot = getPattern(patternId).getSlots().find((candidate) => candidate.getId() === slotId);

    if (slot === undefined) {
        throw new Error(`No slot ${patternId}.${slotId}`);
    }

    return getEligibleMorphemesForSlot(slot, morphemes).map((morpheme) => morpheme.getId());
}

const excluded: Array<[string, string, string[]]> = [
    ["motionToPlace", "person_other", ["grandma", "teacher", "mother", "person"]],
    ["motionToPlace", "motion_verb", ["verb_motion_toDepart"]],
    ["feelingAskingStatement", "person", ["teacher", "grandma", "customer"]],
    ["jobIntroduction", "person_other", ["mother", "grandpa"]],
    ["askPermission", "motion", ["verb_motion_toDepart"]],
    ["mustNotGoThere", "motion", ["verb_motion_toDepart"]],
    ["headedTowardPlace", "motion", ["verb_motion_toArrive"]],
    ["reassertedFeeling", "state", ["feelStressed", "feelUpset", "feelingConfused"]],
    ["looksLikeState", "state", ["feelStressed", "feelUpset", "feelingConfused", "feelSoSo"]],
    ["favourFromSomeone", "verb", ["verb_toRead", "verb_toCook"]],
    ["degreeState", "state", ["weatherWarm", "weatherCool"]],
    ["simpleActivity", "person", ["person"]],
    ["clauseWhileSameSubject", "act2", ["verb_toStroll", "verb_toWash"]],
    ["clauseKeptDoing", "state", ["opinion_important"]],
];

for (const [patternId, slotId, morphemeIdsOut] of excluded) {
    const pool = poolOf(patternId, slotId);

    for (const morphemeId of morphemeIdsOut) {
        expect(`${patternId}.${slotId} still admits ${morphemeId}`, !pool.includes(morphemeId));
    }
}

/* 요리하다 takes no dish: no slot in a pattern with an object particle on {food} may offer it. */
for (const data of patternData) {
    if (!data.koreanTemplate.includes("{food}{objParticle}")) {
        continue;
    }

    for (const slot of data.slots) {
        if (slot.category === "Action") {
            expect(`${data.id}.${slot.id} still admits 요리하다 with a dish object`, !poolOf(data.id, slot.id).includes("verb_toCook"));
        }
    }
}

/* polite_only endings ignore the roll, so 나 can never be their subject. */
for (const data of patternData) {
    if (!data.tags.includes("polite_only")) {
        continue;
    }

    for (const slot of data.slots) {
        if (slot.category === "Person" && slot.role === "Subject") {
            expect(`${data.id}.${slot.id} (polite_only) admits 나`, !poolOf(data.id, slot.id).includes("ICasual"));
        }
    }
}

console.log(`  ${checkCount} checks so far, ${failureCount} failures`);

/* ------------------------------------------------ sweep */

console.log("\n//////////// sweep ////////////");

const SPEECH_LEVELS = ["casual", "polite", "formal"];
const TENSES = ["present", "past", "future"];
const RUNS = 40;

const HONORIFIC_MARKERS = /(시|세요|셨|십니|실 |셔|계시|계세|계셨|계실|계십|주무|드시|드세|드셨|잡수)/;

const TOPIC_FIT_TAGS = ["topicfit_skill", "topicfit_media", "topicfit_news", "topicfit_love", "topicfit_vibe", "topicfit_mbti"];

function registerOfEnding(korean: string): string {
    const text = korean.replace(/[?!.…]+$/u, "").trim();

    if (/(니다|니까)$/.test(text)) {
        return "formal";
    }

    return /(요|죠)$/.test(text) ? "polite" : "casual";
}

const sweepFailures = new Map<string, string>();

function flag(check: string, patternId: string, korean: string): void {
    const key = `${check}: ${patternId}`;

    if (!sweepFailures.has(key)) {
        sweepFailures.set(key, korean);
    }
}

let sweepCount = 0;

for (const data of patternData) {
    const pattern = getPattern(data.id);
    const personSubjectSlotIds = data.slots
        .filter((slot) => slot.category === "Person" && slot.role === "Subject")
        .map((slot) => slot.id);

    for (const speechLevel of SPEECH_LEVELS) {
        for (const tense of TENSES) {
            for (let run = 0; run < RUNS; run += 1) {
                const { korean, resolved } = render(pattern, speechLevel, tense);
                const slots = resolved.resolvedSlots;
                sweepCount += 1;

                if (/니다\?$/.test(korean)) {
                    flag("formal question in 니다", data.id, korean);
                }

                const stripped = korean.replace(/[?!.…]+$/u, "");

                if (/다$/.test(stripped) && !/니다$/.test(stripped)) {
                    flag("bare dictionary 다", data.id, korean);
                }

                if (!resolved.isComplete) {
                    flag("incomplete", data.id, korean);
                }

                const ending = registerOfEnding(korean);

                for (const slotId of personSubjectSlotIds) {
                    const morpheme = slots[slotId]?.isIncluded ? slots[slotId].morpheme : null;

                    if (morpheme === null || morpheme === undefined) {
                        continue;
                    }

                    if (morpheme.getId() === "ICasual" && ending !== "casual") {
                        flag("나 with a polite or formal ending", data.id, korean);
                    }

                    if (morpheme.getId() === "IPolite" && ending === "casual") {
                        flag("저 with a casual ending", data.id, korean);
                    }

                    if (morpheme.getTags().includes("honorable") && !HONORIFIC_MARKERS.test(korean.split(" ").slice(-3).join(" "))) {
                        flag("honorable subject, plain predicate", data.id, korean);
                    }
                }

                const topic = slots.topic?.isIncluded ? slots.topic.morpheme : null;
                const opinion = slots.opinion?.isIncluded ? slots.opinion.morpheme : null;

                if (topic && opinion) {
                    const fits = TOPIC_FIT_TAGS.some((tag) => topic.getTags().includes(tag) && opinion.getTags().includes(tag));

                    if (!fits) {
                        flag("topic and opinion do not fit", data.id, korean);
                    }
                }
            }
        }
    }
}

for (const [key, korean] of sweepFailures) {
    expect(`${key} (e.g. ${korean})`, false);
}

console.log(`  ${sweepCount} sentences, ${sweepFailures.size} distinct problems`);

/* ------------------------------------------------ no-profile generation */

console.log("\n//////////// no profile ////////////");

function buildStructure(variantGroups: EngineVariantOptions): EngineStructure {
    return new EngineStructure(
        "grammarFixesTest", morphemes, [...patterns.values()], true, "", [], [],
        createDefaultVariationControl(), [], [], [], [], variantGroups
    );
}

const generator = new EngineGenerator("grammarFixesTest", "");
const withGroups = buildStructure(live.variantGroups);
const rolledLevels = new Set<string>();
const rolledTenses = new Set<string>();
let clashCount = 0;

for (const patternId of ["wantToEat", "motionToPlace", "softenedRequest", "degreeState", "clauseBut"]) {
    for (let run = 0; run < 150; run += 1) {
        const output = generator.generateFromPatternId(withGroups, patternId, definitions);

        if (output === null) {
            expect(`${patternId}: no output`, false);
            continue;
        }

        const variants = output.getActiveVariants();
        rolledLevels.add(variants.speechLevel ?? "none");
        rolledTenses.add(variants.tense ?? "none");

        const korean = output.getKorean();
        const ending = registerOfEnding(korean);

        if ((/^(나는|나도|내가) /.test(korean) && ending !== "casual") || (/^(저는|저도|제가) /.test(korean) && ending === "casual")) {
            clashCount += 1;
            console.log(`  clash  ${korean}`);
        }
    }
}

expect(`no profile rolled speech levels ${[...rolledLevels].join(",")}`, rolledLevels.size === 3 && !rolledLevels.has("none"));
expect(`no profile rolled tenses ${[...rolledTenses].join(",")}`, rolledTenses.size === 3 && !rolledTenses.has("none"));
expect(`no profile produced ${clashCount} pronoun/ending clashes`, clashCount === 0);
console.log(`  speech levels ${[...rolledLevels].sort().join(", ")}; tenses ${[...rolledTenses].sort().join(", ")}; clashes ${clashCount}`);

/* A structure declaring no variant groups keeps the old behaviour: nothing is rolled. */
const withoutGroups = buildStructure({});
const unrolled = generator.generateFromPatternId(withoutGroups, "wantToEat", definitions);
expect("without variant groups nothing is rolled", unrolled !== null && Object.keys(unrolled.getActiveVariants()).length === 0);

/* A chosen profile still wins over the stand-in. */
const casualOnly = new EngineStructure(
    "grammarFixesTest", morphemes, [...patterns.values()], true, "",
    [new EngineGenerationProfile({ id: "casualOnly", variants: { speechLevel: ["casual"], tense: ["past"] } })],
    [], createDefaultVariationControl(), [], [], [], [], live.variantGroups
);
const chosen = generator.generateFromPatternId(casualOnly, "wantToEat", definitions, {}, "casualOnly");
expect(
    `a chosen profile is used as is (got ${JSON.stringify(chosen?.getActiveVariants())})`,
    chosen !== null && chosen.getActiveVariants().speechLevel === "casual" && chosen.getActiveVariants().tense === "past"
);

expect("morphemes load", morphemeById.size === morphemeData.length);

console.log(`\n${checkCount} checks, ${failureCount} failures.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} grammar-fix check(s) failed.`);
}
