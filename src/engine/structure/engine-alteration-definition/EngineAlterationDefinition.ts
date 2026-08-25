import type { EngineMorphemeCategory } from "../engine-morpheme/EngineMorphemeCategory";
import type { EngineMorphemeFormality } from "../engine-morpheme/EngineMorphemeFormality";
import type { EngineVariantSelection } from "../engine-variant/EngineVariant";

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
    /* What this definition is, on whichever axes matter: { speechLevel: "polite", tense: "past" }.
    A generation rolls one value per group, and a slot listing several endings contributes the
    single one matching every rolled value. Left unset on anything that is not a sentence ending
    — particles, attributives — which then always apply.

    A map rather than named fields, so a new axis is data instead of a schema change. */
    variants?: EngineVariantSelection;
    /* Written when speech level was the only axis. Read on load, never written back. */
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
