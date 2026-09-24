/* Checks every rule in new-alteration-rules.json against the real EngineAlteration rather than
against a reading of what the rules ought to do. Chained cases run a new definition together with
the ending that closes it, because a base that looks right on its own is still wrong if the ending
following it cannot conjugate what it produced — 되다 and 보이다 both depend on an applyAEO
contraction, and a mistake there only shows up at the end of the chain.

The file under test is the transfer file itself, so what passes here is the exact artifact that
gets imported into the engine. */

import newAlterationRulesRaw from "../../../new-alteration-rules.json?raw";
import { EngineAlteration } from "../cycle/engine-alteration/EngineAlteration";
import { EngineMorpheme } from "../structure/engine-morpheme/EngineMorpheme";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";
import { chainEndingFixtures } from "./AlterationChainFixtures";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineMorphemeCategory } from "../structure/engine-morpheme/EngineMorphemeCategory";
import type { ResolvedEngineSlot } from "../structure/engine-resolved-slot/ResolvedEngineSlot";
import type { EngineVariantSelection } from "../structure/engine-variant/EngineVariant";

let failureCount = 0;
let checkCount = 0;

function printSection(title: string): void {
    console.log(`\n////////////${title}/////////////`);
}

const transfer = JSON.parse(newAlterationRulesRaw) as {
    alterationDefinitions: EngineAlterationDefinition[];
};

/* The stored backup predates the 합쇼체 endings, so the one chain that needs a formal ending
carries it here. */
const formalPresent: EngineAlterationDefinition = {
    id: "formalPresent",
    label: "Formal Present",
    korean: "ㅂ/습니다",
    kind: "conjugation",
    canChangeHostWord: true,
    variants: { tense: "present", speechLevel: "formal" },
    notes: "",
    rules: [
        {
            id: "rieul-batchim",
            priority: 10,
            conditions: [
                { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                { target: "currentSlot", type: "finalBatchimIs", values: ["ㄹ"] },
            ],
            operations: [
                { target: "currentSlot", type: "removeEnding", value: "다" },
                { target: "currentSlot", type: "removeFinalBatchim", value: "ㄹ" },
                { target: "currentSlot", type: "attachFinalConsonant", value: "ㅂ" },
                { target: "currentSlot", type: "append", value: "니다" },
            ],
            notes: "살다 -> 삽니다",
        },
        {
            id: "no-batchim",
            priority: 20,
            conditions: [
                { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                { target: "currentSlot", type: "hasBatchim", value: false },
            ],
            operations: [
                { target: "currentSlot", type: "removeEnding", value: "다" },
                { target: "currentSlot", type: "attachFinalConsonant", value: "ㅂ" },
                { target: "currentSlot", type: "append", value: "니다" },
            ],
            notes: "가다 -> 갑니다",
        },
        {
            id: "has-batchim",
            priority: 30,
            conditions: [
                { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                { target: "currentSlot", type: "hasBatchim", value: true },
            ],
            operations: [
                { target: "currentSlot", type: "removeEnding", value: "다" },
                { target: "currentSlot", type: "append", value: "습니다" },
            ],
            notes: "먹다 -> 먹습니다",
        },
    ],
};

const alteration = new EngineAlteration("newAlterationRulesTest", "", [
    ...transfer.alterationDefinitions,
    ...chainEndingFixtures,
    formalPresent,
]);

type Case = {
    korean: string;
    category: EngineMorphemeCategory;
    tags?: string[];
    definitionIds: string[];
    expected: string;
    variants?: EngineVariantSelection;
};

function buildResolvedSlots(
    korean: string,
    category: EngineMorphemeCategory,
    tags: string[],
    definitionIds: string[]
): Record<string, ResolvedEngineSlot> {
    return {
        target: {
            slot: new EngineSlot({
                id: "target",
                category,
                alterationDefinitionIds: definitionIds,
            }),
            morpheme: new EngineMorpheme({ id: `m_${korean}`, korean, category, tags }),
            korean,
            english: "",
            isIncluded: true,
            needsAlteration: true,
            exclusionReason: null,
        },
    };
}

function check(testCase: Case): void {
    checkCount += 1;

    const resolved = buildResolvedSlots(
        testCase.korean,
        testCase.category,
        testCase.tags ?? [],
        testCase.definitionIds
    );
    const actual = alteration.alterResolvedSlots(resolved, testCase.variants ?? {}).target.korean;

    if (actual !== testCase.expected) {
        failureCount += 1;
        console.log(
            `  FAIL  ${testCase.definitionIds.join(" + ")} on ${testCase.korean}: ` +
            `expected ${testCase.expected}, got ${actual}`
        );
    }
}

const V = "Action" as EngineMorphemeCategory;
const A = "DescriptiveState" as EngineMorphemeCategory;
const N = "Person" as EngineMorphemeCategory;
const P = "Particle" as EngineMorphemeCategory;
const BIEUP = ["bieup_irregular"];
const DIGEUT = ["digeut_irregular"];
const HIEUT = ["hieut_irregular"];

function group(
    definitionIds: string[],
    cases: Array<[string, EngineMorphemeCategory, string, string[]?]>
): void {
    for (const [korean, category, expected, tags] of cases) {
        check({ korean, category, tags, definitionIds, expected });
    }
}

printSection("Conditionals");

group(["conditionalMyeon"], [
    ["가다", V, "가면"],
    ["먹다", V, "먹으면"],
    ["만들다", V, "만들면"],
    ["운동하다", V, "운동하면"],
    ["맑다", A, "맑으면"],
    ["있다", A, "있으면"],
    ["없다", A, "없으면"],
    ["춥다", A, "추우면", BIEUP],
    ["듣다", V, "들으면", DIGEUT],
    ["그저 그렇다", A, "그저 그러면", HIEUT],
]);

group(["prohibitionMyeonAn", "politePresent"], [
    ["먹다", V, "먹으면 안 돼요"],
    ["가다", V, "가면 안 돼요"],
    ["놀다", V, "놀면 안 돼요"],
]);

group(["intentConditional"], [
    ["운동하다", V, "운동하려면"],
    ["먹다", V, "먹으려면"],
    ["만들다", V, "만들려면"],
    ["듣다", V, "들으려면", DIGEUT],
]);

group(["concessiveEodo"], [
    ["피곤하다", A, "피곤해도"],
    ["먹다", V, "먹어도"],
    ["가다", V, "가도"],
    ["춥다", A, "추워도", BIEUP],
    ["듣다", V, "들어도", DIGEUT],
    ["그저 그렇다", A, "그저 그래도", HIEUT],
]);

printSection("Nominalizer");

group(["reasonGiTtaemune"], [
    ["먹다", V, "먹기 때문에"],
    ["춥다", A, "춥기 때문에", BIEUP],
    ["살다", V, "살기 때문에"],
]);

group(["beforeGiJeone"], [
    ["자다", V, "자기 전에"],
    ["놀다", V, "놀기 전에"],
]);

group(["startGiSijakhada", "politePast"], [
    ["운동하다", V, "운동하기 시작했어요"],
    ["먹다", V, "먹기 시작했어요"],
]);

printSection("Eul shapes");

group(["whenEulTtae"], [
    ["먹다", V, "먹을 때"],
    ["가다", V, "갈 때"],
    ["만들다", V, "만들 때"],
    ["춥다", A, "추울 때", BIEUP],
    ["듣다", V, "들을 때", DIGEUT],
    ["그저 그렇다", A, "그저 그럴 때", HIEUT],
]);

group(["knowHowEulJul", "politePresent"], [
    ["요리하다", V, "요리할 줄 알아요"],
    ["먹다", V, "먹을 줄 알아요"],
]);

/* 알다 is ㄹ-final, so the formal ending has to drop it: 알 -> 압니다, not 알습니다. */
check({
    korean: "요리하다",
    category: V,
    definitionIds: ["knowHowEulJul", "formalPresent"],
    variants: { tense: "present", speechLevel: "formal" },
    expected: "요리할 줄 압니다",
});

group(["almostEulPponhada", "politePast"], [
    ["가다", V, "갈 뻔했어요"],
    ["먹다", V, "먹을 뻔했어요"],
]);

printSection("Sequencing");

group(["afterGoNaseo"], [["먹다", V, "먹고 나서"], ["놀다", V, "놀고 나서"]]);
group(["assoonasJamaja"], [["오다", V, "오자마자"], ["먹다", V, "먹자마자"]]);
group(["interruptedDaga"], [["먹다", V, "먹다가"], ["가다", V, "가다가"]]);

group(["simultaneousMyeonseo"], [
    ["가다", V, "가면서"],
    ["먹다", V, "먹으면서"],
    ["만들다", V, "만들면서"],
    ["듣다", V, "들으면서", DIGEUT],
]);

group(["duringNeunDongan"], [
    ["놀다", V, "노는 동안"],
    ["만들다", V, "만드는 동안"],
    ["먹다", V, "먹는 동안"],
    ["운동하다", V, "운동하는 동안"],
]);

printSection("Past attributive");

group(["attributivePast"], [
    ["먹다", V, "먹은"],
    ["가다", V, "간"],
    ["만들다", V, "만든"],
    ["놀다", V, "논"],
    ["운동하다", V, "운동한"],
    ["듣다", V, "들은", DIGEUT],
]);

group(["experienceJeokItda", "politePresent"], [
    ["가다", V, "간 적이 있어요"],
    ["먹다", V, "먹은 적이 있어요"],
    ["놀다", V, "논 적이 있어요"],
]);

group(["sinceEunJi"], [
    ["배우다", V, "배운 지"],
    ["먹다", V, "먹은 지"],
]);

group(["advisoryNeunGe"], [
    ["가다", V, "가는 게 좋겠어요"],
    ["놀다", V, "노는 게 좋겠어요"],
    ["먹다", V, "먹는 게 좋겠어요"],
]);

printSection("Spoken enders");

group(["intentionGetda", "politePresent"], [
    ["맛있다", A, "맛있겠어요"],
    ["좋다", A, "좋겠어요"],
]);

check({
    korean: "하다",
    category: V,
    definitionIds: ["intentionGetda", "formalPresent"],
    variants: { tense: "present", speechLevel: "formal" },
    expected: "하겠습니다",
});

group(["explanatoryGeodeunyo"], [
    ["먹다", V, "먹거든요"],
    ["놀다", V, "놀거든요"],
    ["춥다", A, "춥거든요", BIEUP],
    ["재미있다", A, "재미있거든요"],
]);

group(["sharedKnowledgeJanayo"], [
    ["먹다", V, "먹잖아요"],
    ["놀다", V, "놀잖아요"],
    ["재미있다", A, "재미있잖아요"],
]);

/* 보이 + 어 -> 보여 is the contraction the whole definition rests on. */
group(["looksLikeBoida", "politePresent"], [
    ["피곤하다", A, "피곤해 보여요"],
    ["좋다", A, "좋아 보여요"],
    ["춥다", A, "추워 보여요", BIEUP],
]);

printSection("Negative copula");

const copulaCases: Array<[string, string, string, EngineVariantSelection]> = [
    ["copulaNegativePolitePresent", "학생", "학생이 아니에요", { speechLevel: "polite", tense: "present" }],
    ["copulaNegativePolitePresent", "의사", "의사가 아니에요", { speechLevel: "polite", tense: "present" }],
    ["copulaNegativeCasualPresent", "학생", "학생이 아니야", { speechLevel: "casual", tense: "present" }],
    ["copulaNegativeFormalPresent", "의사", "의사가 아닙니다", { speechLevel: "formal", tense: "present" }],
    ["copulaNegativePolitePast", "학생", "학생이 아니었어요", { speechLevel: "polite", tense: "past" }],
    ["copulaNegativeFormalPast", "의사", "의사가 아니었습니다", { speechLevel: "formal", tense: "past" }],
    ["copulaNegativePoliteFuture", "의사", "의사가 아닐 거예요", { speechLevel: "polite", tense: "future" }],
    ["copulaNegativeCasualFuture", "학생", "학생이 아닐 거야", { speechLevel: "casual", tense: "future" }],
    ["copulaNegativeFormalFuture", "학생", "학생이 아닐 겁니다", { speechLevel: "formal", tense: "future" }],
];

for (const [definitionId, korean, expected, variants] of copulaCases) {
    check({ korean, category: N, definitionIds: [definitionId], expected, variants });
}

/* All nine listed on one slot must still yield exactly the one the roll asked for. This is the
failure jobIntroduction hit when its formal copulas were missing and the noun rendered bare. */
const everyNegativeCopula = [...new Set(copulaCases.map(([definitionId]) => definitionId))];

check({
    korean: "학생",
    category: N,
    definitionIds: everyNegativeCopula,
    variants: { speechLevel: "formal", tense: "past" },
    expected: "학생이 아니었습니다",
});

check({
    korean: "의사",
    category: N,
    definitionIds: everyNegativeCopula,
    variants: { speechLevel: "casual", tense: "present" },
    expected: "의사가 아니야",
});

printSection("Particles and short negation");

const particleCases: Array<[string, string]> = [
    ["comparisonLikeParticle", "처럼"],
    ["comparisonThanParticle", "보다"],
    ["exclusiveOnlyParticle", "밖에"],
    ["shortNegationAn", "안"],
    ["shortNegationMot", "못"],
];

for (const [definitionId, expected] of particleCases) {
    check({ korean: "placeholder", category: P, definitionIds: [definitionId], expected });
}

printSection("Supporting morphemes");

/* sinceEunJi stops at 배운 지, so the pattern that uses it needs 되다 to close the sentence.
Worth checking here because 되다 only conjugates correctly through the ㅚ + 어 contraction, and a
morpheme shipped alongside a rule it cannot serve is the same defect as a broken rule. */
const supportingMorphemes = JSON.parse(newAlterationRulesRaw) as {
    morphemes: Array<{ id: string; korean: string; category: string; tags: string[] }>;
};

check({
    korean: "되다",
    category: V,
    definitionIds: ["politePast"],
    expected: "됐어요",
});

check({
    korean: "주다",
    category: V,
    definitionIds: ["politePresent"],
    expected: "줘요",
});

for (const requiredId of ["verb_toBecome", "counter_years", "counter_months", "counter_weeks", "counter_days"]) {
    checkCount += 1;

    if (!supportingMorphemes.morphemes.some((morpheme) => morpheme.id === requiredId)) {
        failureCount += 1;
        console.log(`  FAIL  transfer file is missing the ${requiredId} morpheme`);
    }
}

/* 되다 in a verb_intransitive pool would put 저는 돼요 into thirteen existing patterns. */
const becomeMorpheme = supportingMorphemes.morphemes.find(
    (morpheme) => morpheme.id === "verb_toBecome"
);

checkCount += 1;

if (becomeMorpheme?.tags.includes("verb_intransitive") === true) {
    failureCount += 1;
    console.log("  FAIL  verb_toBecome carries verb_intransitive and would leak into existing pools");
}

printSection("Rule reachability");

/* A rule no word can reach is either wrong or dead weight in the editor. Rather than trust the
cases above to have covered all of them, this drives every definition over a probe lexicon and
counts which rules actually won. */
const probeStems: Array<[string, EngineMorphemeCategory, string[]]> = [
    ["가다", V, []], ["먹다", V, []], ["만들다", V, []], ["운동하다", V, []],
    ["듣다", V, DIGEUT], ["굽다", V, BIEUP],
    ["좋다", A, []], ["흐리다", A, []], ["춥다", A, BIEUP],
    ["그저 그렇다", A, HIEUT], ["맑다", A, []], ["달다", A, []],
    ["학생", N, []], ["의사", N, []], ["placeholder", P, []],
];

const firedRuleIds = new Set<string>();

for (const definition of transfer.alterationDefinitions) {
    for (const rule of definition.rules) {
        /* One definition holding one rule, its operations replaced by a marker. If the marker
        comes back the conditions matched — and they were tested by the engine itself, so a
        change to condition handling cannot slip past this. */
        const probe = new EngineAlteration("probe", "", [{
            ...definition,
            id: "probeDefinition",
            variants: undefined,
            register: undefined,
            rules: [{
                ...rule,
                operations: [{ target: "currentSlot", type: "set", value: "MATCHED" }],
            }],
        }]);

        for (const [korean, category, tags] of probeStems) {
            const resolved = buildResolvedSlots(korean, category, tags, ["probeDefinition"]);

            if (probe.alterResolvedSlots(resolved, {}).target.korean === "MATCHED") {
                firedRuleIds.add(`${definition.id}:${rule.id}`);
                break;
            }
        }
    }
}

const allRuleIds = transfer.alterationDefinitions.flatMap(
    (definition) => definition.rules.map((rule) => `${definition.id}:${rule.id}`)
);
const unreachedRuleIds = allRuleIds.filter((ruleId) => !firedRuleIds.has(ruleId));

console.log(`Reached ${firedRuleIds.size} of ${allRuleIds.length} rules with the probe lexicon.`);

for (const ruleId of unreachedRuleIds) {
    failureCount += 1;
    console.log(`  FAIL  no probe word reaches ${ruleId}`);
}

checkCount += allRuleIds.length;

printSection("Result");

console.log(`Ran ${checkCount} checks across ${transfer.alterationDefinitions.length} definitions.`);

if (failureCount > 0) {
    throw new Error(`${failureCount} alteration check(s) failed.`);
}

console.log("All new alteration rule checks passed.");
