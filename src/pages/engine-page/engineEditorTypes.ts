/* Types shared by the Engine page's editors: tabs, modal state, and the form state each editor edits. */

import type { EngineAlterationCondition, EngineAlterationDefinition, EngineAlterationKind, EngineAlterationOperation, EngineAlterationRule } from "../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineGenerationProfile } from "../../engine/structure/engine-generation-profile/EngineGenerationProfile";
import type { EngineGenerationProfileKind } from "../../engine/structure/engine-generation-profile/EngineGenerationProfileFields";
import type { EngineVariantOptions } from "../../engine/structure/engine-variant/EngineVariant";
import { EngineMorpheme } from "../../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import type { EngineNumberSystem } from "../../engine/structure/engine-morpheme/EngineNumberSystem";
import { EnginePattern } from "../../engine/structure/engine-pattern/EnginePattern";
import { EngineAlterationTemplate } from "../../engine/structure/engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "../../engine/structure/engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "../../engine/structure/engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate } from "../../engine/structure/engine-template/EnginePatternTemplate";
import type { EngineHideMode } from "../../engine/structure/engine-variation-control/EngineVariationControl";
import type { EngineSlotKind } from "../../engine/structure/engine-slot/EngineSlotKind";
import type { EngineOutputLogEntry } from "./engineOutputLog";

export type MainTab = "practice" | "config";

export type ConfigTab = "patterns" | "morphemes" | "alterations" | "vocabularies" | "transfer";

export type PersistenceStatus = "loading" | "ready" | "saving" | "saved" | "error";

export type ConfigListMap = Record<string, string[]>;

export type EditorModal =
    | { kind: "pattern"; mode: "add"; pattern: null }
    | { kind: "pattern"; mode: "edit"; pattern: EnginePattern }
    | { kind: "morpheme"; mode: "add"; morpheme: null }
    | { kind: "morpheme"; mode: "edit"; morpheme: EngineMorpheme }
    | { kind: "alteration"; mode: "add"; definition: null }
    | { kind: "alteration"; mode: "edit"; definition: EngineAlterationDefinition }
    | { kind: "generationProfile"; mode: "add"; generationProfile: null }
    | { kind: "generationProfile"; mode: "edit"; generationProfile: EngineGenerationProfile }
    | null;

/* Everything the export writes, plus the two fields that are only ever the practice panel's
business. Defining it this way is what lets the export take the list straight off screen without
a parallel copy that could fall behind it. */
export type EngineOutputView = EngineOutputLogEntry & {
    resolvedSlotMorphemeIds: Record<string, string>;
    hiddenSide: HiddenSide;
};

export type PatternFormState = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant: Record<string, string>;
    tags: string[];
    notes: string;
    slots: SlotFormState[];
    isEnabled: boolean;
};

export type PatternTemplateSavePayload = {
    constructionTemplate: EngineConstructionTemplate;
    patternTemplate: EnginePatternTemplate;
    originalConstructionTemplateId?: string;
    originalPatternTemplateId?: string;
};

export type MorphemeTemplateSavePayload = {
    morphemeTemplate: EngineMorphemeTemplate;
    originalMorphemeTemplateId?: string;
};

export type AlterationTemplateSavePayload = {
    alterationTemplate: EngineAlterationTemplate;
    originalAlterationTemplateId?: string;
};

export type SlotFormState = {
    formId: string;
    id: string;
    kind: EngineSlotKind;
    literalKorean: string;
    literalEnglish: string;
    category: string;
    role: string;
    isRequired: boolean;
    allowedMorphemeIds: string[];
    allowedTags: string[];
    blockedTags: string[];
    chanceToInclude: string;
    linkedSlotId: string;
    requiresSlotId: string;
    excludedBySlotId: string;
    differentFromSlotId: string;
    fallbackMorphemeId: string;
    alterationDefinitionIds: string[];
    requiredNumberSystem: EngineNumberSystem | "";
    minNumericValue: string;
    maxNumericValue: string;
    notes: string;
    learnerNote: string;
    learnerNotesByMorphemeId: Record<string, string>;
};

export type MorphemeFormState = {
    id: string;
    korean: string;
    english: string;
    category: string;
    tags: string[];
    naturalnessTags: string[];
    isEnabled: boolean;
    formalities: EngineMorphemeFormality[];
    numberSystem: EngineNumberSystem | "";
    numericValue: string;
    notes: string;
    learnerNote: string;
};

export type AlterationFormState = {
    id: string;
    label: string;
    korean: string;
    kind: EngineAlterationKind;
    canChangeHostWord: boolean;
    /* One value per axis this definition claims, empty for anything that is not a sentence
    ending. Groups the vocabulary no longer lists are still carried here, so a definition written
    against an axis that was later renamed survives an edit instead of being silently stripped. */
    variants: Record<string, string>;
    notes: string;
    rules: EngineAlterationRule[];
};

export type GenerationProfileFormState = {
    id: string;
    kind: EngineGenerationProfileKind;
    /* Which values each axis may roll. Same preservation rule as above. */
    variants: EngineVariantOptions;
    blockedFormalities: EngineMorphemeFormality[];
    preferredNaturalnessTags: string[];
    blockedNaturalnessTags: string[];
    preferredTags: string[];
    blockedTags: string[];
    preferredCategories: string[];
    blockedCategories: string[];
    preferredPatternTags: string[];
    blockedPatternTags: string[];
    preferredConstructionTypes: string[];
    blockedConstructionTypes: string[];
    weightBoost: string;
    isEnabled: boolean;
    notes: string;
};

export type VariationControlFormState = {
    id: string;
    hideMode: EngineHideMode;
    lockedSlotIds: string[];
    isEnabled: boolean;
    notes: string;
};

export type HiddenSide = "korean" | "english" | null;

export type AlterationConditionType = EngineAlterationCondition["type"];

export type AlterationOperationType = EngineAlterationOperation["type"];
