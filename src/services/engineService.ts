import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import type { DocumentReference } from "firebase/firestore";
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
import { FIRESTORE_MAXIMUM_DOCUMENT_BYTES, getFirestoreDocumentSize } from "./firestoreDocumentSize";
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

/* ---------------- storage layout ----------------

users/{uid}/engineConfig/current                    every section except patterns
users/{uid}/engineConfig/current/patterns/{id}      one pattern each, with its list position

Firestore caps a document at 1 MiB on every plan, and the patterns alone grew past half of that.
Split out, each pattern document is a few KB, and an edit rewrites only the patterns it changed.

A config written before the split keeps its patterns in the main document's own list. It loads
from that list while the subcollection is empty; its first save moves them out, and because the
main document is replaced whole, the old list goes with it. */

const ENGINE_CONFIG_PATH = ["engineConfig", "current"] as const;

function engineConfigDoc(userId: string) {
    return doc(db, "users", userId, ...ENGINE_CONFIG_PATH);
}

function enginePatternsCollection(userId: string) {
    return collection(db, "users", userId, ...ENGINE_CONFIG_PATH, "patterns");
}

/* A pattern id containing "/" would otherwise start a new path segment. */
function toPatternDocumentId(patternId: string): string {
    return encodeURIComponent(patternId);
}

function enginePatternDoc(userId: string, patternId: string) {
    return doc(enginePatternsCollection(userId), toPatternDocumentId(patternId));
}

type StoredEnginePattern = EnginePatternData & { position: number };

type EngineConfigDocuments = {
    main: EngineConfigSections & { updatedAt: Date };
    patterns: StoredEnginePattern[];
};

function buildEngineConfigDocuments(config: EngineConfigPayload): EngineConfigDocuments {
    const { patterns, ...sections } = serializeEngineConfig(config);

    return {
        main: removeUndefinedValues({ ...sections, updatedAt: new Date() }),
        patterns: (patterns ?? []).map((pattern, position) => removeUndefinedValues({ ...pattern, position })),
    };
}

/* What Firestore held after the last save or read, as key-sorted JSON: the main document (null
when it is missing or unknown) and each pattern document by id. A save compares against it and
writes only what differs — so the Engine page reloading its config into state, or an editor saved
unchanged, costs no write at all. */
type StoredEngineConfig = {
    main: string | null;
    patterns: Map<string, string>;
};

const storedConfigByUser = new Map<string, StoredEngineConfig>();
/* Saves run one at a time, so each compares against what the one before it actually wrote. */
let saveQueue: Promise<void> = Promise.resolve();
let savesInFlight = 0;
let saveGeneration = 0;

/* Key order is not preserved by Firestore, so comparisons go through sorted keys. */
function stableStringify(value: unknown): string {
    if (Array.isArray(value)) {
        return `[${value.map(stableStringify).join(",")}]`;
    }

    if (value !== null && typeof value === "object") {
        return `{${Object.keys(value).sort().map((key) =>
            `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`
        ).join(",")}}`;
    }

    return JSON.stringify(value);
}

function toStoredPatternMap(patterns: StoredEnginePattern[]): Map<string, string> {
    return new Map(patterns.map((pattern) => [pattern.id, stableStringify(pattern)]));
}

/* updatedAt is left out: it is stamped on every build, and is a consequence of a change rather
than a change itself. */
function toStoredMain(main: object): string {
    const { updatedAt: _updatedAt, ...sections } = main as { updatedAt?: unknown };

    return stableStringify(sections);
}

async function readStoredPatterns(userId: string): Promise<StoredEnginePattern[]> {
    const snapshot = await getDocs(enginePatternsCollection(userId));

    return snapshot.docs
        .map((docSnap) => normalizeFirestoreDates(docSnap.data() as StoredEnginePattern))
        .sort((a, b) => a.position - b.position);
}

export async function fetchEngineConfig(userId: string): Promise<EngineConfigPayload | null> {
    /* A read that overlaps a save may see it half-written, so only a read that started and ended
    with no save running may become what the next save compares against. */
    const canRecord = savesInFlight === 0;
    const generationAtStart = saveGeneration;
    const [snapshot, storedPatterns] = await Promise.all([
        getDoc(engineConfigDoc(userId)),
        readStoredPatterns(userId),
    ]);

    const config = snapshot.exists() ? normalizeFirestoreDates(snapshot.data() as EngineConfigDocument) : null;

    if (canRecord && savesInFlight === 0 && generationAtStart === saveGeneration) {
        storedConfigByUser.set(userId, {
            main: config === null ? null : toStoredMain(config),
            patterns: toStoredPatternMap(storedPatterns),
        });
    }

    if (config === null) {
        return null;
    }

    const patterns = storedPatterns.length > 0
        ? storedPatterns.map(({ position: _position, ...pattern }) => pattern)
        : config.patterns ?? [];

    return deserializeEngineConfig({ ...config, patterns });
}

export class EngineConfigSaveError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "EngineConfigSaveError";
    }
}

/* Checked before anything is written, so a refused save leaves Firestore exactly as it was. */
function findSaveProblem(userId: string, documents: EngineConfigDocuments): string | null {
    const seenIds = new Set<string>();

    for (const pattern of documents.patterns) {
        if (seenIds.has(pattern.id)) {
            return `Two patterns share the id "${pattern.id}". Give one a different id; until then, changes are not saved.`;
        }

        seenIds.add(pattern.id);
    }

    const report = measureEngineConfigDocuments(userId, documents);
    const largest = getLargestStoredDocument(report);

    if (largest.bytes > report.limitBytes) {
        return `${largest.label} is ${formatStorageBytes(largest.bytes)}, over Firestore's ${formatStorageBytes(report.limitBytes)} document limit. This change was not saved.`;
    }

    return null;
}

export async function saveEngineConfig(userId: string, config: EngineConfigPayload): Promise<void> {
    const documents = buildEngineConfigDocuments(config);
    const problem = findSaveProblem(userId, documents);

    if (problem !== null) {
        throw new EngineConfigSaveError(problem);
    }

    const save = saveQueue.then(() => writeEngineConfigDocuments(userId, documents));

    saveQueue = save.catch(() => undefined);

    return save;
}

async function writeEngineConfigDocuments(userId: string, documents: EngineConfigDocuments): Promise<void> {
    savesInFlight += 1;
    saveGeneration += 1;

    try {
        /* Never read in this visit: the patterns are read so removed ones can be deleted, and the
        main document is simply written. */
        const previous = storedConfigByUser.get(userId)
            ?? { main: null, patterns: toStoredPatternMap(await readStoredPatterns(userId)) };
        const next: StoredEngineConfig = {
            main: toStoredMain(documents.main),
            patterns: toStoredPatternMap(documents.patterns),
        };
        const writes: EngineConfigWrite[] = [];

        /* Patterns before the main document and deletions last: if a save large enough to need
        several batches stops part-way, nothing is left referring to a pattern that is gone. */
        for (const pattern of documents.patterns) {
            if (previous.patterns.get(pattern.id) !== next.patterns.get(pattern.id)) {
                writes.push({ kind: "set", ref: enginePatternDoc(userId, pattern.id), data: pattern });
            }
        }

        if (previous.main !== next.main) {
            writes.push({ kind: "set", ref: engineConfigDoc(userId), data: documents.main });
        }

        for (const patternId of previous.patterns.keys()) {
            if (!next.patterns.has(patternId)) {
                writes.push({ kind: "delete", ref: enginePatternDoc(userId, patternId) });
            }
        }

        if (writes.length === 0) {
            return;
        }

        await commitEngineConfigWrites(writes);

        storedConfigByUser.set(userId, next);
        /* Dropped after the write lands, so a runtime loaded meanwhile cannot outlive this save. */
        runtimeCache = null;
    } finally {
        savesInFlight -= 1;
    }
}

type EngineConfigWrite =
    | { kind: "set"; ref: DocumentReference; data: object }
    | { kind: "delete"; ref: DocumentReference };

/* Firestore caps a batch at 500 writes. An ordinary save is one batch, so it is atomic; only a
save touching hundreds of patterns at once (a first migration of a very large config) spans more. */
const MAXIMUM_WRITES_PER_BATCH = 450;

async function commitEngineConfigWrites(writes: EngineConfigWrite[]): Promise<void> {
    for (let start = 0; start < writes.length; start += MAXIMUM_WRITES_PER_BATCH) {
        const batch = writeBatch(db);

        for (const write of writes.slice(start, start + MAXIMUM_WRITES_PER_BATCH)) {
            if (write.kind === "set") {
                batch.set(write.ref, write.data);
            } else {
                batch.delete(write.ref);
            }
        }

        await batch.commit();
    }
}

/* ---------------- document size ---------------- */

export type EngineConfigStorageReport = {
    /* The pattern document closest to the limit; null with no patterns. */
    largestPattern: { bytes: number; id: string } | null;
    limitBytes: number;
    mainDocumentBytes: number;
};

/* What a save of this config would store, measured the way Firestore measures it. */
export function measureEngineConfig(userId: string, config: EngineConfigPayload): EngineConfigStorageReport {
    return measureEngineConfigDocuments(userId, buildEngineConfigDocuments(config));
}

function measureEngineConfigDocuments(userId: string, documents: EngineConfigDocuments): EngineConfigStorageReport {
    let largestPattern: EngineConfigStorageReport["largestPattern"] = null;

    for (const pattern of documents.patterns) {
        const bytes = getFirestoreDocumentSize(
            ["users", userId, ...ENGINE_CONFIG_PATH, "patterns", toPatternDocumentId(pattern.id)],
            pattern
        );

        if (largestPattern === null || bytes > largestPattern.bytes) {
            largestPattern = { bytes, id: pattern.id };
        }
    }

    return {
        largestPattern,
        limitBytes: FIRESTORE_MAXIMUM_DOCUMENT_BYTES,
        mainDocumentBytes: getFirestoreDocumentSize(["users", userId, ...ENGINE_CONFIG_PATH], documents.main),
    };
}

/* Whichever stored document is closest to the limit. */
export function getLargestStoredDocument(report: EngineConfigStorageReport): { bytes: number; label: string } {
    if (report.largestPattern !== null && report.largestPattern.bytes > report.mainDocumentBytes) {
        return { bytes: report.largestPattern.bytes, label: `Pattern "${report.largestPattern.id}"` };
    }

    return { bytes: report.mainDocumentBytes, label: "The engine config (everything but patterns)" };
}

export function formatStorageBytes(bytes: number): string {
    return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(2)} MB` : `${Math.round(bytes / 1024)} KB`;
}

/* ---------------- runtime for flashcards ---------------- */

let runtimeCache: { promise: Promise<EngineRuntime>; userId: string } | null = null;

/* The engine as the Engine page would generate with it, for engine flashcards (see
EngineRuntimeBuilder for the fallbacks). Loaded once per visit — the config document plus one read
per pattern — and dropped whenever the Engine page saves, so edits there reach the next card shown. */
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
