import { doc, getDoc, setDoc } from "firebase/firestore";
import type { EngineAlterationDefinition } from "../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineMorpheme } from "../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../engine/structure/engine-morpheme/EngineMorphemeFormality";
import type { EngineNumberSystem } from "../engine/structure/engine-morpheme/EngineNumberSystem";
import { EnginePattern } from "../engine/structure/engine-pattern/EnginePattern";
import { EngineRegisterProfile } from "../engine/structure/engine-register-profile/EngineRegisterProfile";
import { EngineSemanticFrame } from "../engine/structure/engine-semantic-frame/EngineSemanticFrame";
import { EngineAlterationTemplate } from "../engine/structure/engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "../engine/structure/engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "../engine/structure/engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate, type EnginePatternTemplateSlot } from "../engine/structure/engine-template/EnginePatternTemplate";
import { EngineVariationControl, type EngineVariationMode } from "../engine/structure/engine-variation-control/EngineVariationControl";
import { EngineSlot } from "../engine/structure/engine-slot/EngineSlot";
import { db } from "../lib/firebase";
import { normalizeFirestoreDates } from "./firestoreUtils";

export type EngineConfigListMap = Record<string, string[]>;

export type EngineConfigPayload = {
    patterns: EnginePattern[];
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    semanticFrames: EngineSemanticFrame[];
    registerProfiles: EngineRegisterProfile[];
    naturalnessTags: string[];
    variationControls: EngineVariationControl[];
    morphemeTemplates: EngineMorphemeTemplate[];
    patternTemplates: EnginePatternTemplate[];
    alterationTemplates: EngineAlterationTemplate[];
    constructionTemplates: EngineConstructionTemplate[];
    configLists: EngineConfigListMap;
};

type EngineConfigDocument = {
    patterns: EnginePatternData[];
    morphemes: EngineMorphemeData[];
    alterationDefinitions: EngineAlterationDefinition[];
    semanticFrames?: EngineSemanticFrameData[];
    registerProfiles?: EngineRegisterProfileData[];
    naturalnessTags?: string[];
    variationControls?: EngineVariationControlData[];
    morphemeTemplates?: EngineMorphemeTemplateData[];
    patternTemplates?: EnginePatternTemplateData[];
    alterationTemplates?: EngineAlterationTemplateData[];
    constructionTemplates?: EngineConstructionTemplateData[];
    configLists: EngineConfigListMap;
    updatedAt: Date;
};

type EnginePatternData = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
    slots: EngineSlotData[];
    isEnabled: boolean;
    tags: string[];
    notes: string;
    naturalnessTags?: string[];
};

type EngineMorphemeTemplateData = {
    id: string;
    category: string;
    defaultTags: string[];
    defaultNaturalnessTags: string[];
    defaultFormality: EngineMorphemeFormality;
    defaultIsEnabled: boolean;
    suggestedSlotRoles: string[];
    requiredFields: string[];
    isEnabled: boolean;
    notes: string;
};

type EngineSemanticFrameData = {
    id: string;
    preferredTags: string[];
    blockedTags: string[];
    preferredCategories: string[];
    blockedCategories: string[];
    preferredPatternTags: string[];
    blockedPatternTags: string[];
    preferredConstructionTypes: string[];
    blockedConstructionTypes: string[];
    weightBoost: number;
    isEnabled: boolean;
    notes: string;
};

type EngineRegisterProfileData = {
    id: string;
    preferredFormalities: EngineMorphemeFormality[];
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
    weightBoost: number;
    isEnabled: boolean;
    notes: string;
};

type EngineVariationControlData = {
    id: string;
    mode: EngineVariationMode;
    lockedPatternId: string | null;
    lockedMorphemeIds: string[];
    lockedSemanticFrameId: string | null;
    lockedRegisterProfileId: string | null;
    targetSemanticFrameId: string | null;
    targetRegisterProfileId: string | null;
    preferredPatternIds: string[];
    blockedPatternIds: string[];
    preferredMorphemeIds: string[];
    blockedMorphemeIds: string[];
    preferredConstructionTypes: string[];
    blockedConstructionTypes: string[];
    isEnabled: boolean;
    notes: string;
};

type EnginePatternTemplateData = {
    id: string;
    constructionType: string;
    defaultKoreanTemplate: string;
    defaultEnglishTemplate: string;
    templateSlots: EnginePatternTemplateSlot[];
    suggestedAlterationDefinitionIds: string[];
    defaultTags: string[];
    defaultNaturalnessTags: string[];
    preferredSemanticFrameIds: string[];
    blockedSemanticFrameIds: string[];
    isEnabled: boolean;
    notes: string;
};

type EngineConstructionTemplateData = {
    id: string;
    constructionType: string;
    patternTemplateIds: string[];
    alterationTemplateIds: string[];
    morphemeTemplateIds: string[];
    requiredSlotRoles: string[];
    defaultPatternTags: string[];
    defaultNaturalnessTags: string[];
    preferredSemanticFrameIds: string[];
    preferredRegisterProfileIds: string[];
    isEnabled: boolean;
    notes: string;
};

type EngineAlterationTemplateData = {
    id: string;
    label: string;
    defaultKind: EngineAlterationDefinition["kind"];
    defaultTarget: string;
    canChangeHostWord: boolean;
    requiredConditionTypes: string[];
    requiredOperationTypes: string[];
    defaultOperationTypes: string[];
    isEnabled: boolean;
    notes: string;
    templateRules?: EngineAlterationDefinition["rules"];
};

type EngineSlotData = {
    id: string;
    category: string;
    role: string;
    isRequired: boolean;
    allowedTags: string[];
    blockedTags: string[];
    chanceToInclude: number;
    linkedSlotId: string | null;
    fallbackMorphemeId: string | null;
    notes: string;
    alterationDefinitionId?: string;
    alterationDefinitionIds?: string[];
    requiredNumberSystem?: EngineNumberSystem | null;
    minNumericValue?: number | null;
    maxNumericValue?: number | null;
};

type EngineMorphemeData = {
    id: string;
    korean: string;
    english: string;
    category: string;
    tags: string[];
    isEnabled: boolean;
    hasBatchim: boolean;
    formality: EngineMorphemeFormality;
    notes: string;
    naturalnessTags?: string[];
    numberSystem?: EngineNumberSystem | null;
    numericValue?: number | null;
};

function engineConfigDoc(userId: string) {
    return doc(db, "users", userId, "engineConfig", "current");
}

export async function fetchEngineConfig(userId: string): Promise<EngineConfigPayload | null> {
    const snapshot = await getDoc(engineConfigDoc(userId));

    if (!snapshot.exists()) {
        return null;
    }

    return deserializeEngineConfig(
        normalizeFirestoreDates(snapshot.data() as EngineConfigDocument)
    );
}

export async function saveEngineConfig(userId: string, config: EngineConfigPayload) {
    await setDoc(engineConfigDoc(userId), removeUndefinedValues({
        ...serializeEngineConfig(config),
        updatedAt: new Date(),
    }));
}

function serializeEngineConfig(config: EngineConfigPayload): Omit<EngineConfigDocument, "updatedAt"> {
    return {
        patterns: config.patterns.map(serializePattern),
        morphemes: config.morphemes.map(serializeMorpheme),
        alterationDefinitions: config.alterationDefinitions,
        semanticFrames: config.semanticFrames.map(serializeSemanticFrame),
        registerProfiles: config.registerProfiles.map(serializeRegisterProfile),
        naturalnessTags: config.naturalnessTags,
        variationControls: config.variationControls.map(serializeVariationControl),
        morphemeTemplates: config.morphemeTemplates.map(serializeMorphemeTemplate),
        patternTemplates: config.patternTemplates.map(serializePatternTemplate),
        alterationTemplates: config.alterationTemplates.map(serializeAlterationTemplate),
        constructionTemplates: config.constructionTemplates.map(serializeConstructionTemplate),
        configLists: config.configLists,
    };
}

function deserializeEngineConfig(config: EngineConfigDocument): EngineConfigPayload {
    return {
        patterns: (config.patterns ?? []).map(deserializePattern),
        morphemes: (config.morphemes ?? []).map(deserializeMorpheme),
        alterationDefinitions: config.alterationDefinitions ?? [],
        semanticFrames: (config.semanticFrames ?? []).map(deserializeSemanticFrame),
        registerProfiles: (config.registerProfiles ?? []).map(deserializeRegisterProfile),
        naturalnessTags: config.naturalnessTags ?? [],
        variationControls: (config.variationControls ?? []).map(deserializeVariationControl),
        morphemeTemplates: (config.morphemeTemplates ?? []).map(deserializeMorphemeTemplate),
        patternTemplates: (config.patternTemplates ?? []).map(deserializePatternTemplate),
        alterationTemplates: (config.alterationTemplates ?? []).map(deserializeAlterationTemplate),
        constructionTemplates: (config.constructionTemplates ?? []).map(deserializeConstructionTemplate),
        configLists: config.configLists ?? {},
    };
}

function serializePattern(pattern: EnginePattern): EnginePatternData {
    return {
        id: pattern.getId(),
        constructionType: pattern.getConstructionType(),
        koreanTemplate: pattern.getKoreanTemplate(),
        englishTemplate: pattern.getEnglishTemplate(),
        slots: pattern.getSlots().map(serializeSlot),
        isEnabled: pattern.getIsEnabled(),
        tags: pattern.getTags(),
        notes: pattern.getNotes(),
        naturalnessTags: pattern.getNaturalnessTags(),
    };
}

function deserializePattern(pattern: EnginePatternData): EnginePattern {
    return new EnginePattern(
        pattern.id,
        pattern.constructionType,
        pattern.koreanTemplate,
        pattern.englishTemplate,
        (pattern.slots ?? []).map(deserializeSlot),
        pattern.isEnabled,
        pattern.tags ?? [],
        pattern.notes ?? "",
        pattern.naturalnessTags ?? []
    );
}

function serializeMorphemeTemplate(template: EngineMorphemeTemplate): EngineMorphemeTemplateData {
    return {
        id: template.getId(),
        category: template.getCategory(),
        defaultTags: template.getDefaultTags(),
        defaultNaturalnessTags: template.getDefaultNaturalnessTags(),
        defaultFormality: template.getDefaultFormality(),
        defaultIsEnabled: template.getDefaultIsEnabled(),
        suggestedSlotRoles: template.getSuggestedSlotRoles(),
        requiredFields: template.getRequiredFields(),
        isEnabled: template.getIsEnabled(),
        notes: template.getNotes(),
    };
}

function deserializeMorphemeTemplate(template: EngineMorphemeTemplateData): EngineMorphemeTemplate {
    return new EngineMorphemeTemplate(
        template.id,
        template.category,
        template.defaultTags ?? [],
        template.defaultNaturalnessTags ?? [],
        template.defaultFormality ?? "neutral",
        template.defaultIsEnabled ?? true,
        template.suggestedSlotRoles ?? [],
        template.requiredFields ?? [],
        template.isEnabled ?? true,
        template.notes ?? ""
    );
}

function serializeSemanticFrame(frame: EngineSemanticFrame): EngineSemanticFrameData {
    return {
        id: frame.getId(),
        preferredTags: frame.getPreferredTags(),
        blockedTags: frame.getBlockedTags(),
        preferredCategories: frame.getPreferredCategories(),
        blockedCategories: frame.getBlockedCategories(),
        preferredPatternTags: frame.getPreferredPatternTags(),
        blockedPatternTags: frame.getBlockedPatternTags(),
        preferredConstructionTypes: frame.getPreferredConstructionTypes(),
        blockedConstructionTypes: frame.getBlockedConstructionTypes(),
        weightBoost: frame.getWeightBoost(),
        isEnabled: frame.getIsEnabled(),
        notes: frame.getNotes(),
    };
}

function deserializeSemanticFrame(frame: EngineSemanticFrameData): EngineSemanticFrame {
    return new EngineSemanticFrame(
        frame.id,
        frame.preferredTags ?? [],
        frame.blockedTags ?? [],
        frame.preferredCategories ?? [],
        frame.blockedCategories ?? [],
        frame.preferredPatternTags ?? [],
        frame.blockedPatternTags ?? [],
        frame.preferredConstructionTypes ?? [],
        frame.blockedConstructionTypes ?? [],
        frame.weightBoost ?? 1,
        frame.isEnabled ?? true,
        frame.notes ?? ""
    );
}

function serializeRegisterProfile(profile: EngineRegisterProfile): EngineRegisterProfileData {
    return {
        id: profile.getId(),
        preferredFormalities: profile.getPreferredFormalities(),
        blockedFormalities: profile.getBlockedFormalities(),
        preferredNaturalnessTags: profile.getPreferredNaturalnessTags(),
        blockedNaturalnessTags: profile.getBlockedNaturalnessTags(),
        preferredTags: profile.getPreferredTags(),
        blockedTags: profile.getBlockedTags(),
        preferredCategories: profile.getPreferredCategories(),
        blockedCategories: profile.getBlockedCategories(),
        preferredPatternTags: profile.getPreferredPatternTags(),
        blockedPatternTags: profile.getBlockedPatternTags(),
        preferredConstructionTypes: profile.getPreferredConstructionTypes(),
        blockedConstructionTypes: profile.getBlockedConstructionTypes(),
        weightBoost: profile.getWeightBoost(),
        isEnabled: profile.getIsEnabled(),
        notes: profile.getNotes(),
    };
}

function deserializeRegisterProfile(profile: EngineRegisterProfileData): EngineRegisterProfile {
    return new EngineRegisterProfile(
        profile.id,
        profile.preferredFormalities ?? [],
        profile.blockedFormalities ?? [],
        profile.preferredNaturalnessTags ?? [],
        profile.blockedNaturalnessTags ?? [],
        profile.preferredTags ?? [],
        profile.blockedTags ?? [],
        profile.preferredCategories ?? [],
        profile.blockedCategories ?? [],
        profile.preferredPatternTags ?? [],
        profile.blockedPatternTags ?? [],
        profile.preferredConstructionTypes ?? [],
        profile.blockedConstructionTypes ?? [],
        profile.weightBoost ?? 1,
        profile.isEnabled ?? true,
        profile.notes ?? ""
    );
}

function serializeVariationControl(control: EngineVariationControl): EngineVariationControlData {
    return {
        id: control.getId(),
        mode: control.getMode(),
        lockedPatternId: control.getLockedPatternId(),
        lockedMorphemeIds: control.getLockedMorphemeIds(),
        lockedSemanticFrameId: control.getLockedSemanticFrameId(),
        lockedRegisterProfileId: control.getLockedRegisterProfileId(),
        targetSemanticFrameId: control.getTargetSemanticFrameId(),
        targetRegisterProfileId: control.getTargetRegisterProfileId(),
        preferredPatternIds: control.getPreferredPatternIds(),
        blockedPatternIds: control.getBlockedPatternIds(),
        preferredMorphemeIds: control.getPreferredMorphemeIds(),
        blockedMorphemeIds: control.getBlockedMorphemeIds(),
        preferredConstructionTypes: control.getPreferredConstructionTypes(),
        blockedConstructionTypes: control.getBlockedConstructionTypes(),
        isEnabled: control.getIsEnabled(),
        notes: control.getNotes(),
    };
}

function deserializeVariationControl(control: EngineVariationControlData): EngineVariationControl {
    return new EngineVariationControl(
        control.id,
        control.mode ?? "newEverything",
        control.lockedPatternId ?? null,
        control.lockedMorphemeIds ?? [],
        control.lockedSemanticFrameId ?? null,
        control.lockedRegisterProfileId ?? null,
        control.targetSemanticFrameId ?? null,
        control.targetRegisterProfileId ?? null,
        control.preferredPatternIds ?? [],
        control.blockedPatternIds ?? [],
        control.preferredMorphemeIds ?? [],
        control.blockedMorphemeIds ?? [],
        control.preferredConstructionTypes ?? [],
        control.blockedConstructionTypes ?? [],
        control.isEnabled ?? true,
        control.notes ?? ""
    );
}

function serializePatternTemplate(template: EnginePatternTemplate): EnginePatternTemplateData {
    return {
        id: template.getId(),
        constructionType: template.getConstructionType(),
        defaultKoreanTemplate: template.getDefaultKoreanTemplate(),
        defaultEnglishTemplate: template.getDefaultEnglishTemplate(),
        templateSlots: template.getTemplateSlots(),
        suggestedAlterationDefinitionIds: template.getSuggestedAlterationDefinitionIds(),
        defaultTags: template.getDefaultTags(),
        defaultNaturalnessTags: template.getDefaultNaturalnessTags(),
        preferredSemanticFrameIds: template.getPreferredSemanticFrameIds(),
        blockedSemanticFrameIds: template.getBlockedSemanticFrameIds(),
        isEnabled: template.getIsEnabled(),
        notes: template.getNotes(),
    };
}

function deserializePatternTemplate(template: EnginePatternTemplateData): EnginePatternTemplate {
    return new EnginePatternTemplate(
        template.id,
        template.constructionType,
        template.defaultKoreanTemplate,
        template.defaultEnglishTemplate,
        template.templateSlots ?? [],
        template.suggestedAlterationDefinitionIds ?? [],
        template.defaultTags ?? [],
        template.defaultNaturalnessTags ?? [],
        template.preferredSemanticFrameIds ?? [],
        template.blockedSemanticFrameIds ?? [],
        template.isEnabled,
        template.notes ?? ""
    );
}

function serializeAlterationTemplate(template: EngineAlterationTemplate): EngineAlterationTemplateData {
    return {
        id: template.getId(),
        label: template.getLabel(),
        defaultKind: template.getDefaultKind(),
        defaultTarget: template.getDefaultTarget(),
        canChangeHostWord: template.getCanChangeHostWord(),
        requiredConditionTypes: template.getRequiredConditionTypes(),
        requiredOperationTypes: template.getRequiredOperationTypes(),
        defaultOperationTypes: template.getDefaultOperationTypes(),
        isEnabled: template.getIsEnabled(),
        notes: template.getNotes(),
        templateRules: template.getTemplateRules(),
    };
}

function deserializeAlterationTemplate(template: EngineAlterationTemplateData): EngineAlterationTemplate {
    return new EngineAlterationTemplate(
        template.id,
        template.label,
        template.defaultKind ?? "custom",
        template.defaultTarget ?? "currentSlot",
        template.canChangeHostWord ?? false,
        template.requiredConditionTypes ?? [],
        template.requiredOperationTypes ?? [],
        template.defaultOperationTypes ?? [],
        template.isEnabled ?? true,
        template.notes ?? "",
        template.templateRules ?? []
    );
}

function serializeConstructionTemplate(template: EngineConstructionTemplate): EngineConstructionTemplateData {
    return {
        id: template.getId(),
        constructionType: template.getConstructionType(),
        patternTemplateIds: template.getPatternTemplateIds(),
        alterationTemplateIds: template.getAlterationTemplateIds(),
        morphemeTemplateIds: template.getMorphemeTemplateIds(),
        requiredSlotRoles: template.getRequiredSlotRoles(),
        defaultPatternTags: template.getDefaultPatternTags(),
        defaultNaturalnessTags: template.getDefaultNaturalnessTags(),
        preferredSemanticFrameIds: template.getPreferredSemanticFrameIds(),
        preferredRegisterProfileIds: template.getPreferredRegisterProfileIds(),
        isEnabled: template.getIsEnabled(),
        notes: template.getNotes(),
    };
}

function deserializeConstructionTemplate(template: EngineConstructionTemplateData): EngineConstructionTemplate {
    return new EngineConstructionTemplate(
        template.id,
        template.constructionType,
        template.patternTemplateIds ?? [],
        template.alterationTemplateIds ?? [],
        template.morphemeTemplateIds ?? [],
        template.requiredSlotRoles ?? [],
        template.defaultPatternTags ?? [],
        template.defaultNaturalnessTags ?? [],
        template.preferredSemanticFrameIds ?? [],
        template.preferredRegisterProfileIds ?? [],
        template.isEnabled,
        template.notes ?? ""
    );
}

function serializeSlot(slot: EngineSlot): EngineSlotData {
    return {
        id: slot.getId(),
        category: slot.getCategory(),
        role: slot.getRole(),
        isRequired: slot.getIsRequired(),
        allowedTags: slot.getAllowedTags(),
        blockedTags: slot.getBlockedTags(),
        chanceToInclude: slot.getChanceToInclude(),
        linkedSlotId: slot.getLinkedSlotId(),
        fallbackMorphemeId: slot.getFallbackMorphemeId(),
        notes: slot.getNotes(),
        alterationDefinitionIds: slot.getAlterationDefinitionIds(),
        requiredNumberSystem: slot.getRequiredNumberSystem(),
        minNumericValue: slot.getMinNumericValue(),
        maxNumericValue: slot.getMaxNumericValue(),
    };
}

function deserializeSlot(slot: EngineSlotData): EngineSlot {
    return new EngineSlot(
        slot.id,
        slot.category,
        slot.role,
        slot.isRequired,
        slot.allowedTags ?? [],
        slot.blockedTags ?? [],
        slot.chanceToInclude,
        slot.linkedSlotId ?? null,
        slot.fallbackMorphemeId ?? null,
        slot.notes ?? "",
        slot.alterationDefinitionIds ?? slot.alterationDefinitionId ?? [],
        slot.requiredNumberSystem ?? null,
        slot.minNumericValue ?? null,
        slot.maxNumericValue ?? null
    );
}

function serializeMorpheme(morpheme: EngineMorpheme): EngineMorphemeData {
    return {
        id: morpheme.getId(),
        korean: morpheme.getKorean(),
        english: morpheme.getEnglish(),
        category: morpheme.getCategory(),
        tags: morpheme.getTags(),
        isEnabled: morpheme.getIsEnabled(),
        hasBatchim: morpheme.getHasBatchim(),
        formality: morpheme.getFormality(),
        notes: morpheme.getNotes(),
        naturalnessTags: morpheme.getNaturalnessTags(),
        numberSystem: morpheme.getNumberSystem(),
        numericValue: morpheme.getNumericValue(),
    };
}

function deserializeMorpheme(morpheme: EngineMorphemeData): EngineMorpheme {
    return new EngineMorpheme(
        morpheme.id,
        morpheme.korean,
        morpheme.english,
        morpheme.category,
        morpheme.tags ?? [],
        morpheme.isEnabled,
        morpheme.hasBatchim,
        morpheme.formality ?? "neutral",
        morpheme.notes ?? "",
        morpheme.naturalnessTags ?? [],
        morpheme.numberSystem ?? null,
        morpheme.numericValue ?? null
    );
}

function removeUndefinedValues<T>(value: T): T {
    if (Array.isArray(value)) {
        return value.map(removeUndefinedValues) as T;
    }

    if (value instanceof Date || value === null || typeof value !== "object") {
        return value;
    }

    return Object.fromEntries(
        Object.entries(value)
            .filter(([, item]) => item !== undefined)
            .map(([key, item]) => [key, removeUndefinedValues(item)])
    ) as T;
}
