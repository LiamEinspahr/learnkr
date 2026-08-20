import { doc, getDoc, setDoc } from "firebase/firestore";
import type { EngineAlterationDefinition } from "../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineMorpheme } from "../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../engine/structure/engine-morpheme/EngineMorphemeFormality";
import { EnginePattern } from "../engine/structure/engine-pattern/EnginePattern";
import { EngineConstructionTemplate } from "../engine/structure/engine-template/EngineConstructionTemplate";
import { EnginePatternTemplate, type EnginePatternTemplateSlot } from "../engine/structure/engine-template/EnginePatternTemplate";
import { EngineSlot } from "../engine/structure/engine-slot/EngineSlot";
import { db } from "../lib/firebase";
import { normalizeFirestoreDates } from "./firestoreUtils";

export type EngineConfigListMap = Record<string, string[]>;

export type EngineConfigPayload = {
    patterns: EnginePattern[];
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    patternTemplates: EnginePatternTemplate[];
    constructionTemplates: EngineConstructionTemplate[];
    configLists: EngineConfigListMap;
};

type EngineConfigDocument = {
    patterns: EnginePatternData[];
    morphemes: EngineMorphemeData[];
    alterationDefinitions: EngineAlterationDefinition[];
    patternTemplates?: EnginePatternTemplateData[];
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
        patternTemplates: config.patternTemplates.map(serializePatternTemplate),
        constructionTemplates: config.constructionTemplates.map(serializeConstructionTemplate),
        configLists: config.configLists,
    };
}

function deserializeEngineConfig(config: EngineConfigDocument): EngineConfigPayload {
    return {
        patterns: (config.patterns ?? []).map(deserializePattern),
        morphemes: (config.morphemes ?? []).map(deserializeMorpheme),
        alterationDefinitions: config.alterationDefinitions ?? [],
        patternTemplates: (config.patternTemplates ?? []).map(deserializePatternTemplate),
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
        pattern.notes ?? ""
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
        slot.alterationDefinitionIds ?? slot.alterationDefinitionId ?? []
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
        morpheme.notes ?? ""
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
