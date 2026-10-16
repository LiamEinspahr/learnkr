import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";
import { engineDefaultImportPayload } from "./EngineDefaultImportPayload";

const baseDefaultEngineAlterationDefinitions: EngineAlterationDefinition[] = [
    {
        id: "attributivePresent",
        label: "Attributive Present",
        korean: "(으)ㄴ / 는",
        kind: "conjugation",
        canChangeHostWord: true,
        notes: "Turns verbs/states into present noun-modifying forms.",
        rules: [
            {
                id: "descriptive-bieup-irregular",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["DescriptiveState"] },
                    { target: "currentSlot", type: "hasTag", value: "bieup_irregular" },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "removeFinalBatchim", value: "ㅂ" },
                    { target: "currentSlot", type: "append", value: "운" },
                ],
                notes: "춥다 -> 추운.",
            },
            {
                id: "descriptive-no-batchim",
                priority: 20,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["DescriptiveState"] },
                    { target: "currentSlot", type: "hasBatchim", value: false },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "attachFinalConsonant", value: "ㄴ" },
                ],
                notes: "예쁘다 -> 예쁜.",
            },
            {
                id: "descriptive-with-batchim",
                priority: 30,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["DescriptiveState"] },
                    { target: "currentSlot", type: "hasBatchim", value: true },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "은" },
                ],
                notes: "좋다 -> 좋은.",
            },
            {
                id: "action-present-attributive",
                priority: 40,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "는" },
                ],
                notes: "먹다 -> 먹는.",
            },
        ],
    },
    {
        id: "politePresent",
        label: "Polite Present",
        korean: "아/어요",
        kind: "conjugation",
        canChangeHostWord: true,
        notes: "Basic 아/어요 style present polite form.",
        rules: [
            {
                id: "digeut-irregular",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                    { target: "currentSlot", type: "hasTag", value: "digeut_irregular" },
                    { target: "currentSlot", type: "finalBatchimIs", values: ["ㄷ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "replaceFinalBatchim", from: "ㄷ", to: "ㄹ" },
                    { target: "currentSlot", type: "applyAEO", suffix: "요" },
                ],
                notes: "듣다 -> 들어요.",
            },
            {
                id: "bieup-irregular",
                priority: 20,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                    { target: "currentSlot", type: "hasTag", value: "bieup_irregular" },
                    { target: "currentSlot", type: "finalBatchimIs", values: ["ㅂ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "removeFinalBatchim", value: "ㅂ" },
                    { target: "currentSlot", type: "append", value: "워요" },
                ],
                notes: "춥다 -> 추워요.",
            },
            {
                id: "default",
                priority: 100,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action", "DescriptiveState"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "applyAEO", suffix: "요" },
                ],
                notes: "먹다 -> 먹어요.",
            },
        ],
    },
    {
        id: "becomingProgressivePastPolite",
        label: "Becoming Progressive Past Polite",
        korean: "아/어지고 있었어요",
        kind: "conjugation",
        canChangeHostWord: true,
        notes: "Conversational state-change progressive past using 아/어지고 있었어요.",
        rules: [
            {
                id: "bieup-irregular",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["DescriptiveState"] },
                    { target: "currentSlot", type: "hasTag", value: "bieup_irregular" },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "removeFinalBatchim", value: "ㅂ" },
                    { target: "currentSlot", type: "append", value: "워지고 있었어요" },
                ],
                notes: "춥다 -> 추워지고 있었어요.",
            },
            {
                id: "default",
                priority: 100,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["DescriptiveState"] },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "applyAEO", suffix: "지고 있었어요" },
                ],
                notes: "예쁘다 -> 예뻐지고 있었어요.",
            },
        ],
    },
    {
        id: "instrumentalDirectionParticle",
        label: "으로/로",
        korean: "으로/로",
        kind: "particle",
        canChangeHostWord: false,
        notes: "Selects 으로 or 로 from the linked/host slot's batchim.",
        rules: [
            {
                id: "rieul-batchim",
                priority: 10,
                conditions: [
                    { target: "linkedSlot", type: "finalBatchimIs", values: ["ㄹ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: "로" },
                ],
                notes: "발 + 으로/로 -> 발로.",
            },
            {
                id: "has-batchim-not-rieul",
                priority: 20,
                conditions: [
                    { target: "linkedSlot", type: "hasBatchim", value: true },
                    { target: "linkedSlot", type: "finalBatchimIsNot", values: ["ㄹ"] },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: "으로" },
                ],
                notes: "손 + 으로/로 -> 손으로.",
            },
            {
                id: "no-batchim",
                priority: 30,
                conditions: [
                    { target: "linkedSlot", type: "hasBatchim", value: false },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: "로" },
                ],
                notes: "이 + 으로/로 -> 이로.",
            },
        ],
    },
    {
        id: "objectParticle",
        label: "을/를",
        korean: "을/를",
        kind: "particle",
        canChangeHostWord: false,
        notes: "Selects 을 or 를 from the linked/host slot's batchim.",
        rules: [
            {
                id: "has-batchim",
                priority: 10,
                conditions: [
                    { target: "linkedSlot", type: "hasBatchim", value: true },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: "을" },
                ],
                notes: "물 + 을/를 -> 물을.",
            },
            {
                id: "no-batchim",
                priority: 20,
                conditions: [
                    { target: "linkedSlot", type: "hasBatchim", value: false },
                ],
                operations: [
                    { target: "currentSlot", type: "set", value: "를" },
                ],
                notes: "커피 + 을/를 -> 커피를.",
            },
        ],
    },
    {
        id: "quotedCommand",
        label: "라고 하다/으라고 하다",
        korean: "라고 하다 / 으라고 하다",
        kind: "quotative",
        canChangeHostWord: true,
        notes: "Command quotative selected by verb stem batchim.",
        rules: [
            {
                id: "no-batchim",
                priority: 10,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                    { target: "currentSlot", type: "hasBatchim", value: false },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "라고 하다" },
                ],
                notes: "가다 -> 가라고 하다.",
            },
            {
                id: "has-batchim",
                priority: 20,
                conditions: [
                    { target: "currentSlot", type: "categoryIs", values: ["Action"] },
                    { target: "currentSlot", type: "hasBatchim", value: true },
                ],
                operations: [
                    { target: "currentSlot", type: "removeEnding", value: "다" },
                    { target: "currentSlot", type: "append", value: "으라고 하다" },
                ],
                notes: "먹다 -> 먹으라고 하다.",
            },
        ],
    },
];

export const defaultEngineAlterationDefinitions: EngineAlterationDefinition[] =
    mergeAlterationDefinitions([
        ...baseDefaultEngineAlterationDefinitions,
        ...engineDefaultImportPayload.alterationDefinitions,
    ]);

function mergeAlterationDefinitions(
    alterationDefinitions: EngineAlterationDefinition[]
): EngineAlterationDefinition[] {
    const definitionsById = new Map<string, EngineAlterationDefinition>();

    for (const alterationDefinition of alterationDefinitions) {
        definitionsById.set(alterationDefinition.id, alterationDefinition);
    }

    return [...definitionsById.values()];
}
