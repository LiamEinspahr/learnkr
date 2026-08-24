import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";

export type EngineAlterationDefinitionId = string;

export type EngineAlterationKind =
    | "conjugation"
    | "particle"
    | "ending"
    | "connector"
    | "quotative"
    | "custom";

export type EngineAlterationTarget =
    | "currentSlot"
    | "linkedSlot"
    | "previousSlot";

export type EngineAlterationDefinition = {
    id: EngineAlterationDefinitionId;
    label: string;
    korean: string;
    kind: EngineAlterationKind;
    canChangeHostWord: boolean;
    /* The speech level this definition produces, for the ones that end a sentence. A slot set
    to conjugate to the active register looks for the definition carrying it, which keeps the
    knowledge with the thing that has it: politePresent obviously produces the polite level, and
    adding a fourth speech level becomes data rather than an edit to every pattern. Left unset
    on definitions that are not sentence endings, such as particles and attributives. */
    register?: EngineMorphemeFormality;
    notes: string;
    rules: EngineAlterationRule[];
};

export type EngineAlterationRule = {
    id: string;
    priority: number;
    conditions: EngineAlterationCondition[];
    operations: EngineAlterationOperation[];
    notes: string;
};

export type EngineAlterationCondition =
    | { target: EngineAlterationTarget; type: "categoryIs"; values: EngineMorphemeCategory[] }
    | { target: EngineAlterationTarget; type: "hasTag"; value: string }
    | { target: EngineAlterationTarget; type: "lacksTag"; value: string }
    | { target: EngineAlterationTarget; type: "hasBatchim"; value: boolean }
    | { target: EngineAlterationTarget; type: "finalBatchimIs"; values: string[] }
    | { target: EngineAlterationTarget; type: "finalBatchimIsNot"; values: string[] }
    | { target: EngineAlterationTarget; type: "baseEndsWith"; values: string[] }
    | { target: EngineAlterationTarget; type: "stemEndsWith"; values: string[] };

export type EngineAlterationOperation =
    | { target: EngineAlterationTarget; type: "set"; value: string }
    | { target: EngineAlterationTarget; type: "removeEnding"; value: string }
    | { target: EngineAlterationTarget; type: "replaceEnding"; from: string; to: string }
    | { target: EngineAlterationTarget; type: "append"; value: string }
    | { target: EngineAlterationTarget; type: "attachFinalConsonant"; value: string }
    | { target: EngineAlterationTarget; type: "removeFinalBatchim"; value?: string }
    | { target: EngineAlterationTarget; type: "replaceFinalBatchim"; from: string; to: string }
    | { target: EngineAlterationTarget; type: "applyAEO"; suffix: string };
