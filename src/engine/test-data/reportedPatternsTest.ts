/* Checks reported-patterns.json against the real orchestrator and renderer.

Both families - reportedX (content flips) and reportedNOTX (saying negated, content flips) - are
resolved under all nine speechLevel x tense rolls, many times each, so every branch comes up.
Korean and English must agree on polarity every time, and the pinned section fixes the positive
branch of each reportedX to exactly what the pre-rebuild pattern rendered.

The live 2026-09-22 export supplies morphemes and the existing definitions; alteration-fixes.json
overlays the marker-only quotedNounStatement, and 하다 is added because that export predates it.
돕다 and 굽다 are added so the request marker's ㅂ rules have something to run on. */

import reportedRaw from "../../../reported-patterns.json?raw";
import liveConfigRaw from "../../../engine-config-live-2026-09-22.json?raw";
import alterationFixesRaw from "../../../alteration-fixes.json?raw";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import { EngineRenderer } from "../cycle/engine-renderer/EngineRenderer";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorphemeInput } from "../structure/engine-morpheme/EngineMorphemeFields";
import type { EngineSlotInput } from "../structure/engine-slot/EngineSlotFields";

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

let failureCount = 0;
let checkCount = 0;

function expect(label: string, condition: boolean): void {
    checkCount += 1;

    if (!condition) {
        failureCount += 1;
        console.log(`  FAIL  ${label}`);
    }
}

const reported = JSON.parse(reportedRaw) as {
    patterns: PatternData[];
    alterationDefinitions: EngineAlterationDefinition[];
};
const live = JSON.parse(liveConfigRaw) as {
    morphemes: EngineMorphemeInput[];
    alterationDefinitions: EngineAlterationDefinition[];
};
const fixes = JSON.parse(alterationFixesRaw) as { alterationDefinitions: EngineAlterationDefinition[] };

const definitionsById = new Map<string, EngineAlterationDefinition>();

for (const definition of [
    ...live.alterationDefinitions,
    ...fixes.alterationDefinitions,
    ...reported.alterationDefinitions,
]) {
    definitionsById.set(definition.id, definition);
}

const definitions = [...definitionsById.values()];

const morphemes = [
    ...live.morphemes,
    { id: "verb_toDo", korean: "하다", english: "do", category: "Action", tags: ["hada_verb", "verb_toDo"] },
    { id: "test_toHelp", korean: "돕다", english: "help", category: "Action", tags: ["bieup_irregular"] },
    { id: "test_toGrill", korean: "굽다", english: "grill", category: "Action", tags: ["bieup_irregular"] },
].map((morpheme) => new EngineMorpheme(morpheme as EngineMorphemeInput));

for (const pattern of reported.patterns) {
    for (const slot of pattern.slots) {
        for (const alterationId of slot.alterationDefinitionIds ?? []) {
            expect(`${pattern.id}.${slot.id}: unknown alteration ${alterationId}`, definitionsById.has(alterationId));
        }
    }
}

const orchestrator = new EngineOrchestrator("reportedTest", "");
const renderer = new EngineRenderer("reportedTest", "");

function buildPattern(data: PatternData): EnginePattern {
    return new EnginePattern(
        data.id, data.constructionType, data.koreanTemplate, data.englishTemplate,
        data.slots.map((slot) => new EngineSlot(slot)), data.isEnabled, data.tags, data.notes,
        data.naturalnessTags, data.englishTemplatesByVariant
    );
}

function render(pattern: EnginePattern, variants: Record<string, string>, locks: Record<string, string> = {}) {
    const resolved = orchestrator.resolvePattern(pattern, morphemes, definitions, locks, null, variants);
    const rendered = renderer.renderPattern(
        pattern.getKoreanTemplate(),
        pattern.getEnglishTemplateForVariants(resolved.activeVariants),
        resolved.koreanSlotValues,
        resolved.englishSlotValues
    );

    return { ...rendered, isComplete: resolved.isComplete };
}

const SPEECH_LEVELS = ["casual", "polite", "formal"];
const TENSES = ["present", "past", "future"];
const RUNS = 40;

/* Korean that only the negated-content branch produces. */
const NEGATED_CONTENT = /지 않|지 말|아니라고/;
/* The reporting 하다 with 안 in front, in any of its conjugations. */
const NEGATED_SAYING = / 안 [하해했할합]/;

for (const data of reported.patterns) {
    const isNot = data.id.includes("NOT");
    const pattern = buildPattern(data);

    console.log(`\n//////////// ${data.id} ////////////`);

    let positiveRuns = 0;
    let negativeRuns = 0;

    for (const speechLevel of SPEECH_LEVELS) {
        for (const tense of TENSES) {
            let sample = "";

            for (let run = 0; run < RUNS; run += 1) {
                const rendered = render(pattern, { speechLevel, tense });
                const where = `${data.id} [${speechLevel}/${tense}] "${rendered.korean}" / "${rendered.english}"`;

                expect(`${where}: incomplete`, rendered.isComplete);
                expect(`${where}: unsubstituted placeholder`, !/[{}]/.test(rendered.korean + rendered.english));
                expect(`${where}: 하다 left in dictionary form`, !/하다$/.test(rendered.korean));
                expect(
                    `${where}: reporting verb ${isNot ? "not negated" : "negated"}`,
                    NEGATED_SAYING.test(rendered.korean) === isNot
                );

                /* One English negative per negated half: the saying (NOT family) and the content. */
                const contentNegated = NEGATED_CONTENT.test(rendered.korean);
                const englishNegatives = (rendered.english.match(/n't|\bnot\b/g) ?? []).length;

                expect(
                    `${where}: English polarity disagrees with Korean`,
                    englishNegatives === (isNot ? 1 : 0) + (contentNegated ? 1 : 0)
                );

                if (contentNegated) {
                    negativeRuns += 1;
                } else {
                    positiveRuns += 1;
                }

                sample = `${rendered.korean}  |  ${rendered.english}`;
            }

            console.log(`  ${speechLevel.padEnd(6)} ${tense.padEnd(7)} ${sample}`);
        }
    }

    console.log(`  content: ${positiveRuns} positive, ${negativeRuns} negated`);
    expect(`${data.id}: never produced positive content`, positiveRuns > 0);
    expect(`${data.id}: never produced negated content`, negativeRuns > 0);
}

/* Positive reportedX forms are exactly what the one-slot originals rendered, except where a
marker fixes the original (맛있느냐고). The rest pin every other branch once. */
console.log("\n//////////// Pinned forms ////////////");

const friend = { person: "friend" };
const pinned: Array<[string, Record<string, string>, string, string]> = [
    ["reportedSpeech", { ...friend, activity_pos: "verb_toExercise" }, "polite/present", "친구는 운동한다고 해요"],
    ["reportedSpeech", { ...friend, activity_pos: "verb_toPlay" }, "polite/past", "친구는 논다고 했어요"],
    ["reportedSpeech", { ...friend, activity_neg: "verb_toExercise" }, "polite/present", "친구는 운동하지 않는다고 해요"],
    ["reportedState", { ...friend, state_pos: "feelTired" }, "polite/present", "친구는 피곤하다고 해요"],
    ["reportedState", { ...friend, state_neg: "feelTired" }, "formal/past", "친구는 피곤하지 않다고 했습니다"],
    ["reportedJob", { ...friend, job_pos: "job_doctor" }, "polite/present", "친구는 의사라고 해요"],
    ["reportedJob", { ...friend, job_neg: "job_student" }, "casual/past", "친구는 학생이 아니라고 했어"],
    ["reportedPastTrip", { ...friend, place: "location_theater", motion_pos: "verb_motion_toGo" }, "polite/present", "친구는 극장에 갔다고 해요"],
    ["reportedPastTrip", { ...friend, place: "location_theater", motion_neg: "verb_motion_toGo" }, "polite/past", "친구는 극장에 가지 않았다고 했어요"],
    ["reportedFutureTrip", { ...friend, place: "houseNormal", motion_pos: "verb_motion_toGo" }, "polite/past", "친구는 집에 갈 거라고 했어요"],
    ["reportedQuestion", { ...friend, state_pos: "feelTired" }, "polite/past", "친구는 피곤하냐고 했어요"],
    ["reportedQuestion", { ...friend, state_neg: "feelTired" }, "polite/past", "친구는 피곤하지 않냐고 했어요"],
    ["reportedFormalQuestion", { ...friend, food: "gimbap", taste_pos: "opinion_good" }, "polite/past", "친구는 김밥이 좋으냐고 했어요"],
    ["reportedFormalQuestion", { ...friend, food: "gimbap", taste_pos: "tasty" }, "polite/past", "친구는 김밥이 맛있느냐고 했어요"],
    ["reportedCommand", { ...friend, food: "gimbap", verb_pos: "eatCasual" }, "polite/past", "친구는 김밥을 먹으라고 했어요"],
    ["reportedCommand", { ...friend, food: "gimbap", verb_pos: "verb_toMake" }, "polite/past", "친구는 김밥을 만들라고 했어요"],
    ["reportedCommand", { ...friend, food: "gimbap", verb_neg: "eatCasual" }, "polite/past", "친구는 김밥을 먹지 말라고 했어요"],
    ["reportedSuggestion", { ...friend, food: "gimbap", verb_pos: "eatCasual" }, "polite/past", "친구는 김밥을 먹자고 했어요"],
    ["reportedSuggestion", { ...friend, food: "gimbap", verb_neg: "verb_toMake" }, "polite/past", "친구는 김밥을 만들지 말자고 했어요"],
    ["reportedNOTSpeech", { ...friend, activity_neg: "verb_toExercise" }, "polite/past", "친구는 운동하지 않는다고 안 했어요"],
    ["reportedNOTState", { ...friend, state_pos: "feelTired" }, "polite/past", "친구는 피곤하다고 안 했어요"],
    ["reportedNOTJob", { ...friend, job_neg: "job_doctor" }, "casual/past", "친구는 의사가 아니라고 안 했어"],
    ["reportedNOTCommand", { ...friend, food: "gimbap", verb_neg: "eatCasual" }, "polite/past", "친구는 김밥을 먹지 말라고 안 했어요"],
    ["reportedNOTFutureTrip", { ...friend, place: "houseNormal", motion_neg: "verb_motion_toGo" }, "polite/future", "친구는 집에 가지 않을 거라고 안 할 거예요"],
    ["requestRelayed", { ...friend, food: "gimbap", verb_pos: "verb_toMake" }, "polite/past", "친구는 김밥을 만들어 달라고 했어요"],
    ["requestRelayed", { ...friend, food: "gimbap", verb_pos: "verb_toMake" }, "casual/present", "친구는 김밥을 만들어 달라고 해"],
    ["requestRelayed", { ...friend, food: "gimbap", verb_neg: "verb_toMake" }, "polite/past", "친구는 김밥을 만들지 말아 달라고 했어요"],
    ["statedIntention", { ...friend, activity_pos: "verb_toExercise" }, "polite/past", "친구는 운동하겠다고 했어요"],
    ["statedIntention", { ...friend, activity_neg: "verb_toExercise" }, "formal/present", "친구는 운동하지 않겠다고 합니다"],
];

for (const [patternId, locks, variantKey, expected] of pinned) {
    const data = reported.patterns.find((candidate) => candidate.id === patternId);

    if (data === undefined) {
        expect(`missing pattern ${patternId}`, false);
        continue;
    }

    const [speechLevel, tense] = variantKey.split("/");
    const rendered = render(buildPattern(data), { speechLevel, tense }, locks);

    console.log(`  ${rendered.korean === expected ? "ok  " : "FAIL"}  ${rendered.korean}  |  ${rendered.english}`);
    expect(`${patternId}: expected "${expected}", got "${rendered.korean}"`, rendered.korean === expected);
}

/* The request marker's irregular rules, which the pattern's pool never reaches. */
console.log("\n//////////// quotedRequestMarker irregulars ////////////");

const markerCases: Array<[string, string[], string]> = [
    ["verb_toListen", ["quotedRequestMarker"], "들어 달라고"],
    ["test_toHelp", ["quotedRequestMarker"], "도와 달라고"],
    ["test_toGrill", ["quotedRequestMarker"], "구워 달라고"],
    ["test_toHelp", ["prohibitionBase", "quotedRequestMarker"], "돕지 말아 달라고"],
    ["verb_toListen", ["prohibitionBase", "quotedRequestMarker"], "듣지 말아 달라고"],
];

for (const [morphemeId, chain, expected] of markerCases) {
    const pattern = new EnginePattern(
        "markerCase", "BasicStatement", "{v}", "{v}",
        [new EngineSlot({
            id: "v",
            kind: "morpheme",
            category: "Action",
            role: "PredicateAction",
            isRequired: true,
            chanceToInclude: 1,
            allowedMorphemeIds: [morphemeId],
            fallbackMorphemeId: morphemeId,
            alterationDefinitionIds: chain,
        } as EngineSlotInput & { id: string })],
        true, [], "", [], {}
    );
    const rendered = render(pattern, {});

    console.log(`  ${rendered.korean === expected ? "ok  " : "FAIL"}  ${rendered.korean}`);
    expect(`${morphemeId} + ${chain.join(" + ")}: expected "${expected}", got "${rendered.korean}"`, rendered.korean === expected);
}

console.log(`\n${checkCount} checks, ${failureCount} failures.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} reported-pattern check(s) failed.`);
}
