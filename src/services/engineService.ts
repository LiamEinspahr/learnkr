import { doc, getDoc, setDoc } from "firebase/firestore";
import type { EngineAlterationDefinition } from "../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineMorpheme } from "../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeInput } from "../engine/structure/engine-morpheme/EngineMorphemeFields";
import type { EngineMorphemeFormality } from "../engine/structure/engine-morpheme/EngineMorphemeFormality";
import type { EngineNumberSystem } from "../engine/structure/engine-morpheme/EngineNumberSystem";
import { EnginePattern } from "../engine/structure/engine-pattern/EnginePattern";
import { EngineGenerationProfile } from "../engine/structure/engine-generation-profile/EngineGenerationProfile";
import type { EngineGenerationProfileInput } from "../engine/structure/engine-generation-profile/EngineGenerationProfileFields";
import { EngineAlterationTemplate } from "../engine/structure/engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "../engine/structure/engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "../engine/structure/engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate, type EnginePatternTemplateSlot } from "../engine/structure/engine-template/EnginePatternTemplate";
import { EngineVariationControl, type EngineHideMode } from "../engine/structure/engine-variation-control/EngineVariationControl";
import type { EngineVariantOptions } from "../engine/structure/engine-variant/EngineVariant";
import { createDefaultVariationControl } from "../engine/structure/EngineStructure";
import { buildEngineRuntime } from "../flashcards/cycle/engine/EngineRuntimeBuilder";
import type { EngineRuntime } from "../flashcards/cycle/engine/EngineCardGeneration";
import { EngineSlot } from "../engine/structure/engine-slot/EngineSlot";
import type { EngineSlotInput } from "../engine/structure/engine-slot/EngineSlotFields";
import { db } from "../lib/firebase";
import { normalizeFirestoreDates } from "./firestoreUtils";

export type EngineConfigListMap = Record<string, string[]>;

export type EngineConfigPayload = {
    patterns: EnginePattern[];
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    generationProfiles: EngineGenerationProfile[];
    naturalnessTags: string[];
    variantGroups: EngineVariantOptions;
    variationControl: EngineVariationControl;
    morphemeTemplates: EngineMorphemeTemplate[];
    patternTemplates: EnginePatternTemplate[];
    alterationTemplates: EngineAlterationTemplate[];
    constructionTemplates: EngineConstructionTemplate[];
    configLists: EngineConfigListMap;
};

/* Every list is optional because this same type describes two things: a document read back from
Firestore, and an Import/Export file that may carry only the sections the user picked. Every
read below already guards with ?? for the first reason, so the second costs nothing. */
export type EngineConfigDocument = {
    patterns?: EnginePatternData[];
    morphemes?: EngineMorphemeData[];
    alterationDefinitions?: EngineAlterationDefinition[];
    generationProfiles?: EngineGenerationProfileData[];
    /* Written before the two profile kinds were merged. Read on load, never written back. */
    semanticFrames?: EngineGenerationProfileData[];
    registerProfiles?: EngineGenerationProfileData[];
    naturalnessTags?: string[];
    /* Absent in configs written before variant groups were editable, which fall back to the
    shipped defaults rather than to no axes at all. */
    variantGroups?: EngineVariantOptions;
    variationControl?: EngineVariationControlData;
    /* Written when practice settings were still a named list. Read only, so an older config
    keeps its first control instead of silently resetting. */
    variationControls?: EngineVariationControlData[];
    morphemeTemplates?: EngineMorphemeTemplateData[];
    patternTemplates?: EnginePatternTemplateData[];
    alterationTemplates?: EngineAlterationTemplateData[];
    constructionTemplates?: EngineConstructionTemplateData[];
    configLists?: EngineConfigListMap;
    updatedAt?: Date;
};

/* The stored document minus its timestamp: exactly what an export file holds. */
export type EngineConfigSections = Omit<EngineConfigDocument, "updatedAt">;

type EnginePatternData = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant?: Record<string, string>;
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
    defaultFormalities?: EngineMorphemeFormality[];
    /* Written when a template carried exactly one formality, which could not express 저 being
    both polite and formal. Read on load, never written back. */
    defaultFormality?: EngineMorphemeFormality;
    defaultIsEnabled: boolean;
    suggestedSlotRoles: string[];
    requiredFields: string[];
    isEnabled: boolean;
    notes: string;
};

type EngineVariationControlData = {
    id: string;
    hideMode?: EngineHideMode;
    lockedSlotIds?: string[];
    isEnabled?: boolean;
    notes?: string;
};

type EnginePatternTemplateData = {
    id: string;
    constructionType: string;
    defaultKoreanTemplate: string;
    defaultEnglishTemplate: string;
    defaultEnglishTemplatesByVariant?: Record<string, string>;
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
    defaultKorean?: string;
    defaultVariants?: Record<string, string>;
};

/* The stored shape is the slot's own field bag, so a new slot field needs no edit here. The
older singular alteration id is part of that type too, and EngineSlot migrates it on the way
in. */
type EngineSlotData = EngineSlotInput;

/* The stored shape is the morpheme's own field bag, and the older single formality and
hand-entered batchim are part of that type, migrated by EngineMorpheme on the way in. */
type EngineMorphemeData = EngineMorphemeInput;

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
    runtimeCache = null;

    await setDoc(engineConfigDoc(userId), removeUndefinedValues({
        ...serializeEngineConfig(config),
        updatedAt: new Date(),
    }));
}

/* ---------------- runtime for flashcards ---------------- */

let runtimeCache: { promise: Promise<EngineRuntime>; userId: string } | null = null;

/* The engine as the Engine page would generate with it, for engine flashcards (see
EngineRuntimeBuilder for the fallbacks). Loaded once per visit — one document read — and dropped
whenever the Engine page saves, so edits there reach the next card shown. */
export function loadEngineRuntime(userId: string): Promise<EngineRuntime> {
    if (runtimeCache?.userId !== userId) {
        const promise = fetchEngineConfig(userId).then((saved) => buildEngineRuntime(saved));

        promise.catch(() => {
            if (runtimeCache?.promise === promise) {
                runtimeCache = null;
            }
        });
        runtimeCache = { promise, userId };
    }

    return runtimeCache.promise;
}

/* Exported so Import/Export reads and writes the exact shape Firestore holds, rather than a
second format that would have to be kept in step with this one. */
export function serializeEngineConfig(config: EngineConfigPayload): EngineConfigSections {
    return {
        patterns: config.patterns.map(serializePattern),
        morphemes: config.morphemes.map(serializeMorpheme),
        alterationDefinitions: config.alterationDefinitions,
        generationProfiles: config.generationProfiles.map(serializeGenerationProfile),
        naturalnessTags: config.naturalnessTags,
        variantGroups: config.variantGroups,
        variationControl: serializeVariationControl(config.variationControl),
        morphemeTemplates: config.morphemeTemplates.map(serializeMorphemeTemplate),
        patternTemplates: config.patternTemplates.map(serializePatternTemplate),
        alterationTemplates: config.alterationTemplates.map(serializeAlterationTemplate),
        constructionTemplates: config.constructionTemplates.map(serializeConstructionTemplate),
        configLists: config.configLists,
    };
}

/* Exported alongside the serializer, which is what makes an imported file inherit every
migration tier below for free: a backup written before the profile merge still loads. */
export function deserializeEngineConfig(config: EngineConfigDocument): EngineConfigPayload {
    return {
        patterns: (config.patterns ?? []).map(deserializePattern),
        morphemes: (config.morphemes ?? []).map(deserializeMorpheme),
        alterationDefinitions: config.alterationDefinitions ?? [],
        generationProfiles: deserializeGenerationProfiles(config),
        naturalnessTags: config.naturalnessTags ?? [],
        variantGroups: config.variantGroups ?? {},
        variationControl: deserializeVariationControl(
            config.variationControl ?? config.variationControls?.[0]
        ),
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
        englishTemplatesByVariant: pattern.getEnglishTemplatesByVariant(),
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
        pattern.naturalnessTags ?? [],
        pattern.englishTemplatesByVariant ?? {}
    );
}

function serializeMorphemeTemplate(template: EngineMorphemeTemplate): EngineMorphemeTemplateData {
    return {
        id: template.getId(),
        category: template.getCategory(),
        defaultTags: template.getDefaultTags(),
        defaultNaturalnessTags: template.getDefaultNaturalnessTags(),
        defaultFormalities: template.getDefaultFormalities(),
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
        deserializeTemplateFormalities(template),
        template.defaultIsEnabled ?? true,
        template.suggestedSlotRoles ?? [],
        template.requiredFields ?? [],
        template.isEnabled ?? true,
        template.notes ?? ""
    );
}

/* An empty list means the template does not narrow speech level, which is what most of the
lexicon wants. The older single value only becomes a one-item list when it was actually set, so
a template written before this never gains a filter it did not have. */
function deserializeTemplateFormalities(template: EngineMorphemeTemplateData): EngineMorphemeFormality[] {
    if (template.defaultFormalities !== undefined) {
        return template.defaultFormalities;
    }

    if (template.defaultFormality === undefined || template.defaultFormality === "neutral") {
        return [];
    }

    return [template.defaultFormality];
}

type EngineGenerationProfileData = EngineGenerationProfileInput;

function serializeGenerationProfile(profile: EngineGenerationProfile): EngineGenerationProfileData {
    return profile.toFields();
}

/* A config saved before the merge holds two separate arrays. Both are read into the one list and
tagged with the kind they used to be, so nothing a user authored is lost on first load. Once
saved again the document carries only generationProfiles. */
function deserializeGenerationProfiles(config: EngineConfigDocument): EngineGenerationProfile[] {
    if (config.generationProfiles !== undefined) {
        return config.generationProfiles.map((profile) => new EngineGenerationProfile(profile));
    }

    return [
        ...(config.semanticFrames ?? []).map((frame) =>
            new EngineGenerationProfile({ kind: "semantic", ...frame })
        ),
        ...(config.registerProfiles ?? []).map((profile) =>
            new EngineGenerationProfile({ kind: "register", ...profile })
        ),
    ];
}

function serializeVariationControl(control: EngineVariationControl): EngineVariationControlData {
    return {
        id: control.getId(),
        hideMode: control.getHideMode(),
        lockedSlotIds: control.getLockedSlotIds(),
        isEnabled: control.getIsEnabled(),
        notes: control.getNotes(),
    };
}

/* Documents written before variation controls were reduced to hideMode and lockedSlotIds
carry the old mode and locked/preferred id lists. Those fields are simply dropped here, and
the defaults below let such a document load as an inert "off" control. */
function deserializeVariationControl(control?: EngineVariationControlData): EngineVariationControl {
    if (control === undefined) {
        return createDefaultVariationControl();
    }

    return new EngineVariationControl(
        control.id,
        control.hideMode ?? "off",
        control.lockedSlotIds ?? [],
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
        defaultEnglishTemplatesByVariant: template.getDefaultEnglishTemplatesByVariant(),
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
        template.notes ?? "",
        template.defaultEnglishTemplatesByVariant ?? {}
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
        defaultKorean: template.getDefaultKorean(),
        defaultVariants: template.getDefaultVariants(),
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
        template.templateRules ?? [],
        template.defaultKorean ?? "",
        template.defaultVariants ?? {}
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
    return slot.toFields();
}

function deserializeSlot(slot: EngineSlotData): EngineSlot {
    return new EngineSlot(slot);
}

function serializeMorpheme(morpheme: EngineMorpheme): EngineMorphemeData {
    return morpheme.toFields();
}

function deserializeMorpheme(morpheme: EngineMorphemeData): EngineMorpheme {
    return new EngineMorpheme(morpheme);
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
