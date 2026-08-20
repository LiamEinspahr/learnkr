import { engineStructureTestData } from "../test-data/EngineStructureTestData";
import { EngineOrchestrator } from "../cycle/engine-orchestrator/EngineOrchestrator";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";

const orchestrator = new EngineOrchestrator(
    "testOrchestrator",
    "Manual test runner"
);

const morphemes = engineStructureTestData.getMorphemes();

for (const currPattern of engineStructureTestData.getPatterns()) {
    console.log("\n=========================================");
    console.log(`Pattern: ${currPattern.getId()}`);

    const output = orchestrator.resolvePattern(currPattern, morphemes);

    console.log(`Korean: ${output.getKorean()}`);
    console.log(`English: ${output.getEnglish()}`);
    console.log(`Complete: ${output.getIsComplete()}`);
    console.log("Resolved morphemes:", output.getResolvedSlotMorphemeIds());
    console.log("=========================================\n");
}

const chainAlterationDefinitions: EngineAlterationDefinition[] = [
    {
        id: "wantToBaseTest",
        label: "Want To Base Test",
        korean: "고 싶다",
        kind: "conjugation",
        canChangeHostWord: true,
        notes: "Smoke-test-only base transform for alteration chaining.",
        rules: [
            {
                id: "action-default",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "고 싶다" },
                ],
                notes: "듣다 -> 듣고 싶다.",
            },
        ],
    },
    {
        id: "politePastTest",
        label: "Polite Past Test",
        korean: "었어요",
        kind: "conjugation",
        canChangeHostWord: true,
        notes: "Smoke-test-only final transform for alteration chaining.",
        rules: [
            {
                id: "replace-final-da",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "baseEndsWith", values: ["다"] },
                ],
                operations: [
                    { target: "currentSlot", type: "replaceEnding", from: "다", to: "었어요" },
                ],
                notes: "듣고 싶다 -> 듣고 싶었어요.",
            },
        ],
    },
];

const chainedPattern = new EnginePattern(
    "listenWantToPastChain",
    "BasicStatement",
    "저는 음악을 {action}",
    "I wanted to {action} to music",
    [
        new EngineSlot(
            "action",
            "Action",
            "PredicateAction",
            true,
            ["hearing_action"],
            [],
            1,
            null,
            null,
            "Alteration chain smoke test.",
            ["wantToBaseTest", "politePastTest"]
        ),
    ],
    true,
    ["alteration_chain"],
    "Tests chained alterations."
);

const chainedOutput = orchestrator.resolvePattern(
    chainedPattern,
    morphemes,
    chainAlterationDefinitions
);

console.log("\n=========================================");
console.log(`Pattern: ${chainedPattern.getId()}`);
console.log(`Korean: ${chainedOutput.getKorean()}`);
console.log(`English: ${chainedOutput.getEnglish()}`);
console.log(`Complete: ${chainedOutput.getIsComplete()}`);
console.log("Resolved morphemes:", chainedOutput.getResolvedSlotMorphemeIds());
console.log("=========================================\n");
