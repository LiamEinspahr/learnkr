import { engineStructureTestData } from "../test-data/EngineStructureTestData";
import { EngineGenerator } from "../cycle/engine-generator/EngineGenerator";
import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import { defaultEngineAlterationDefinitions } from "../structure/engine-alteration-definition/DefaultEngineAlterationDefinitions";
import { EngineStructure } from "../structure/EngineStructure";
import { EnginePattern } from "../structure/engine-pattern/EnginePattern";
import { EngineSlot } from "../structure/engine-slot/EngineSlot";

const generator = new EngineGenerator(
    "testGenerator",
    "Manual test runner"
);

for (const currPattern of engineStructureTestData.getPatterns()) {
    console.log("\n=========================================");
    console.log(`Pattern: ${currPattern.getId()}`);

    const output = generator.generateFromPatternId(
        engineStructureTestData,
        currPattern.getId()
    );

    if (output === null) {
        console.log("No output generated.");
        console.log("=========================================\n");
        continue;
    }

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
    "{subject}{subjectParticle} 음악을 {action}",
    "{subject} wanted to {action} to music",
    [
        new EngineSlot({
            id: "subject",
            category: "Pronoun",
            role: "Subject",
            allowedTags: ["first_person"],
            notes: "First person pronoun, chosen by register.",
        }),
        new EngineSlot({
            id: "subjectParticle",
            category: "Particle",
            role: "ParticleMarker",
            allowedTags: ["topic_particle"],
            linkedSlotId: "subject",
            alterationDefinitionIds: ["topicParticle"],
            notes: "Topic particle agreeing with the pronoun's batchim.",
        }),
        new EngineSlot({
            id: "action",
            category: "Action",
            role: "PredicateAction",
            allowedTags: ["hearing_action"],
            alterationDefinitionIds: ["wantToBaseTest", "politePastTest"],
            notes: "Alteration chain smoke test.",
        }),
    ],
    true,
    ["alteration_chain"],
    "Tests chained alterations."
);

const chainedStructure = new EngineStructure(
    "chainedAlterationTestStructure",
    engineStructureTestData.getMorphemes(),
    [chainedPattern],
    true,
    "Temporary structure for chained alteration testing."
);

/* Passing a definition list replaces the defaults rather than adding to them, so the topic
particle has to come along or the subject slot renders its unaltered placeholder 은. */
const chainedOutput = generator.generateFromPatternId(
    chainedStructure,
    chainedPattern.getId(),
    [...chainAlterationDefinitions, ...defaultEngineAlterationDefinitions]
);

console.log("\n=========================================");
console.log(`Pattern: ${chainedPattern.getId()}`);
if (chainedOutput === null) {
    console.log("No output generated.");
} else {
    console.log(`Korean: ${chainedOutput.getKorean()}`);
    console.log(`English: ${chainedOutput.getEnglish()}`);
    console.log(`Complete: ${chainedOutput.getIsComplete()}`);
    console.log("Resolved morphemes:", chainedOutput.getResolvedSlotMorphemeIds());
}
console.log("=========================================\n");
