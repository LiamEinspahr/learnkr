/* Fixed option lists and labels the Engine page's editors offer. */

import type { EngineAlterationTarget } from "../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineGenerationProfileKind } from "../../engine/structure/engine-generation-profile/EngineGenerationProfileFields";
import { TENSE_GROUP, buildVariantKey } from "../../engine/structure/engine-variant/EngineVariant";
import type { EngineMorphemeFormality } from "../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import type { EngineNumberSystem } from "../../engine/structure/engine-morpheme/EngineNumberSystem";
import type { EngineHideMode } from "../../engine/structure/engine-variation-control/EngineVariationControl";
import type { EngineSlotExclusionReason } from "../../engine/structure/engine-resolved-slot/EngineSlotExclusionReason";
import type { AlterationConditionType, AlterationOperationType } from "./engineEditorTypes";

export const alterationTargets: EngineAlterationTarget[] = ["currentSlot", "linkedSlot", "previousSlot"];

export const conditionTypes: AlterationConditionType[] = [
    "categoryIs",
    "hasTag",
    "lacksTag",
    "hasBatchim",
    "finalBatchimIs",
    "finalBatchimIsNot",
    "baseEndsWith",
    "stemEndsWith",
];

export const operationTypes: AlterationOperationType[] = [
    "set",
    "removeEnding",
    "replaceEnding",
    "append",
    "attachFinalConsonant",
    "removeFinalBatchim",
    "replaceFinalBatchim",
    "applyAEO",
];

export const formalityOptions: EngineMorphemeFormality[] = ["casual", "neutral", "polite", "formal", "honorific", "slang"];

export const generationProfileKinds: EngineGenerationProfileKind[] = ["semantic", "register", "custom"];

const tenseOptions = ["present", "past", "future"];

/* Korean marks tense and politeness on the verb; English marks tense with a different word and
politeness not at all, so only the tense axis gets its own English template. */
export const englishVariantKeys = tenseOptions.map((tense) => buildVariantKey(TENSE_GROUP, tense));

export const numberSystemOptions: EngineNumberSystem[] = ["native", "sino"];

export const hideModes: EngineHideMode[] = ["off", "hideKorean", "hideEnglish", "hideRandom"];

export const hideModeLabels: Record<EngineHideMode, string> = {
    off: "Off",
    hideKorean: "Hide Korean sentence",
    hideEnglish: "Hide English sentence",
    hideRandom: "Hide random side",
};

/* A dropped slot renders as nothing, so the detail view has to say which of the four ways it
went missing — the difference between a deliberate variation and an empty lexicon. */
export const exclusionReasonLabels: Record<EngineSlotExclusionReason, string> = {
    dependencyUnmet: "Left out — a slot it depends on is not in this sentence",
    excludedBySlot: "Left out — a slot it cannot appear alongside is here",
    notSelected: "Left out — the chance roll skipped it this time",
    noMorphemeFound: "Left out — nothing in the lexicon fits this slot",
};

export const operationDescriptions: Record<AlterationOperationType, string> = {
    set: "Replace the target text completely.",
    removeEnding: "Remove this exact ending if it is present.",
    replaceEnding: "Swap one exact ending for another.",
    append: "Add text to the end of the target.",
    attachFinalConsonant: "Attach a final consonant to the last syllable.",
    removeFinalBatchim: "Remove the final batchim, optionally only if it matches.",
    replaceFinalBatchim: "Change one final batchim into another.",
    applyAEO: "Apply 아/어 contraction, then add the suffix.",
};

export const conditionDescriptions: Record<AlterationConditionType, string> = {
    categoryIs: "Target morpheme category is one of these.",
    hasTag: "Target morpheme has this tag.",
    lacksTag: "Target morpheme does not have this tag.",
    hasBatchim: "Target stem does or does not end with batchim.",
    finalBatchimIs: "Target stem ends with one of these final consonants.",
    finalBatchimIsNot: "Target stem does not end with these final consonants.",
    baseEndsWith: "Current target text ends with one of these strings.",
    stemEndsWith: "Target text without 다 ends with one of these strings.",
};
