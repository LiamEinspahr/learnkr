import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import Modal from "../../components/modal/Modal";
import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { useConfirm } from "../../components/confirm-dialog/useConfirm";
import { EngineGenerator } from "../../engine/cycle/engine-generator/EngineGenerator";
import { defaultEngineAlterationDefinitions } from "../../engine/structure/engine-alteration-definition/DefaultEngineAlterationDefinitions";
import type {
    EngineAlterationCondition,
    EngineAlterationDefinition,
    EngineAlterationKind,
    EngineAlterationOperation,
    EngineAlterationRule,
    EngineAlterationTarget,
} from "../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import type { EngineOutputSlotDetail } from "../../engine/structure/engine-output/EngineOutputSlotDetail";
import { EngineStructure } from "../../engine/structure/EngineStructure";
import { EngineGenerationProfile } from "../../engine/structure/engine-generation-profile/EngineGenerationProfile";
import type { EngineGenerationProfileKind } from "../../engine/structure/engine-generation-profile/EngineGenerationProfileFields";
import {
    TENSE_GROUP,
    buildVariantKey,
    getDefinitionVariants,
    type EngineVariantOptions,
} from "../../engine/structure/engine-variant/EngineVariant";
import { EngineMorpheme } from "../../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import type { EngineNumberSystem } from "../../engine/structure/engine-morpheme/EngineNumberSystem";
import { EnginePattern } from "../../engine/structure/engine-pattern/EnginePattern";
import { EngineAlterationTemplate } from "../../engine/structure/engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "../../engine/structure/engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "../../engine/structure/engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate } from "../../engine/structure/engine-template/EnginePatternTemplate";
import { EngineVariationControl, type EngineHideMode } from "../../engine/structure/engine-variation-control/EngineVariationControl";
import { EngineSlot } from "../../engine/structure/engine-slot/EngineSlot";
import type { EngineSlotExclusionReason } from "../../engine/structure/engine-resolved-slot/EngineSlotExclusionReason";
import type { EngineSlotKind } from "../../engine/structure/engine-slot/EngineSlotKind";
import type { EngineSlotFields, EngineSlotInput } from "../../engine/structure/engine-slot/EngineSlotFields";
import { getEligibleMorphemesForSlot } from "../../engine/structure/engine-slot/EngineSlotEligibility";
import { getPredicateStem, getStemBatchim, hasFinalBatchim } from "../../engine/hangul/Hangul";
import { engineStructureTestData } from "../../engine/test-data/EngineStructureTestData";
import { auth } from "../../lib/firebase";
import {
    EngineConfigSaveError,
    fetchEngineConfig,
    formatStorageBytes,
    getLargestStoredDocument,
    measureEngineConfig,
    saveEngineConfig,
    type EngineConfigPayload,
    type EngineConfigStorageReport,
} from "../../services/engineService";
import EngineTransferPanel from "./ui/engine-transfer-panel/EngineTransferPanel";
import {
    buildOutputLogFile,
    stringifyOutputLogFile,
    type EngineOutputLogEntry,
} from "./engineOutputLog";
import styles from "./EnginePage.module.css";

type MainTab = "practice" | "config";
type ConfigTab = "patterns" | "morphemes" | "alterations" | "vocabularies" | "transfer";
type PersistenceStatus = "loading" | "ready" | "saving" | "saved" | "error";
type ConfigListMap = Record<string, string[]>;

type EditorModal =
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
type EngineOutputView = EngineOutputLogEntry & {
    resolvedSlotMorphemeIds: Record<string, string>;
    hiddenSide: HiddenSide;
};

type PatternFormState = {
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

type PatternTemplateSavePayload = {
    constructionTemplate: EngineConstructionTemplate;
    patternTemplate: EnginePatternTemplate;
    originalConstructionTemplateId?: string;
    originalPatternTemplateId?: string;
};

type MorphemeTemplateSavePayload = {
    morphemeTemplate: EngineMorphemeTemplate;
    originalMorphemeTemplateId?: string;
};

type AlterationTemplateSavePayload = {
    alterationTemplate: EngineAlterationTemplate;
    originalAlterationTemplateId?: string;
};

type SlotFormState = {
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

type MorphemeFormState = {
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

type AlterationFormState = {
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

type GenerationProfileFormState = {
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

type VariationControlFormState = {
    id: string;
    hideMode: EngineHideMode;
    lockedSlotIds: string[];
    isEnabled: boolean;
    notes: string;
};

type HiddenSide = "korean" | "english" | null;

type AlterationConditionType = EngineAlterationCondition["type"];
type AlterationOperationType = EngineAlterationOperation["type"];

const alterationTargets: EngineAlterationTarget[] = ["currentSlot", "linkedSlot", "previousSlot"];
const conditionTypes: AlterationConditionType[] = [
    "categoryIs",
    "hasTag",
    "lacksTag",
    "hasBatchim",
    "finalBatchimIs",
    "finalBatchimIsNot",
    "baseEndsWith",
    "stemEndsWith",
];
const operationTypes: AlterationOperationType[] = [
    "set",
    "removeEnding",
    "replaceEnding",
    "append",
    "attachFinalConsonant",
    "removeFinalBatchim",
    "replaceFinalBatchim",
    "applyAEO",
];
const formalityOptions: EngineMorphemeFormality[] = ["casual", "neutral", "polite", "formal", "honorific", "slang"];
const generationProfileKinds: EngineGenerationProfileKind[] = ["semantic", "register", "custom"];
const tenseOptions = ["present", "past", "future"];

/* Korean marks tense and politeness on the verb; English marks tense with a different word and
politeness not at all, so only the tense axis gets its own English template. */
const englishVariantKeys = tenseOptions.map((tense) => buildVariantKey(TENSE_GROUP, tense));

/* Undefined rather than an empty map when no axis is set, so an unconditional definition stays
unconditional instead of claiming a group it does not constrain. Groups cleared in the form are
dropped; groups the vocabulary does not list are kept, because a form that rebuilt this map from
the axes it happened to know about is exactly what silently erased the others. */
function pruneDefinitionVariants(variants: Record<string, string>): Record<string, string> | undefined {
    const claimed = Object.entries(variants).filter(([, value]) => value !== "");

    return claimed.length === 0 ? undefined : Object.fromEntries(claimed);
}

/* The same rule for a profile, whose axes hold several values each. */
function pruneProfileVariants(variants: EngineVariantOptions): EngineVariantOptions {
    return Object.fromEntries(
        Object.entries(variants).filter(([, values]) => values.length > 0)
    );
}

/* Every axis to show a control for: the configured vocabulary first, then any group this record
already claims that the vocabulary has since dropped, so it stays visible and editable rather
than invisibly riding along. */
function getEditableVariantGroups(
    variantGroups: EngineVariantOptions,
    claimedGroups: string[]
): string[] {
    const configuredGroups = Object.keys(variantGroups);

    return [
        ...configuredGroups,
        ...claimedGroups.filter((group) => !configuredGroups.includes(group)),
    ];
}

function describeVariantOptions(variants: EngineVariantOptions): string {
    const described = Object.entries(variants)
        .filter(([, values]) => values.length > 0)
        .map(([group, values]) => `${group}: ${values.join("/")}`);

    return described.length === 0 ? "" : ` · ${described.join(" · ")}`;
}
const numberSystemOptions: EngineNumberSystem[] = ["native", "sino"];
/* Used only when no existing morpheme or slot carries a number, so a brand new config has a
sensible starting point. Editable afterwards like any other config list. */
const seedNumericCategories = ["Quantity"];
/* Decided once per generation and stored on the output, so a random side does not reshuffle
every time the practice panel re-renders. Kept at module scope because it is only ever called
from the generate handler, never during render. */
function resolveHiddenSide(hideMode: EngineHideMode): HiddenSide {
    if (hideMode === "hideKorean") return "korean";
    if (hideMode === "hideEnglish") return "english";
    if (hideMode === "hideRandom") return Math.random() < 0.5 ? "korean" : "english";

    return null;
}

const hideModes: EngineHideMode[] = ["off", "hideKorean", "hideEnglish", "hideRandom"];
const hideModeLabels: Record<EngineHideMode, string> = {
    off: "Off",
    hideKorean: "Hide Korean sentence",
    hideEnglish: "Hide English sentence",
    hideRandom: "Hide random side",
};

/* A dropped slot renders as nothing, so the detail view has to say which of the four ways it
went missing — the difference between a deliberate variation and an empty lexicon. */
const exclusionReasonLabels: Record<EngineSlotExclusionReason, string> = {
    dependencyUnmet: "Left out — a slot it depends on is not in this sentence",
    excludedBySlot: "Left out — a slot it cannot appear alongside is here",
    notSelected: "Left out — the chance roll skipped it this time",
    noMorphemeFound: "Left out — nothing in the lexicon fits this slot",
};

const operationDescriptions: Record<AlterationOperationType, string> = {
    set: "Replace the target text completely.",
    removeEnding: "Remove this exact ending if it is present.",
    replaceEnding: "Swap one exact ending for another.",
    append: "Add text to the end of the target.",
    attachFinalConsonant: "Attach a final consonant to the last syllable.",
    removeFinalBatchim: "Remove the final batchim, optionally only if it matches.",
    replaceFinalBatchim: "Change one final batchim into another.",
    applyAEO: "Apply 아/어 contraction, then add the suffix.",
};

const conditionDescriptions: Record<AlterationConditionType, string> = {
    categoryIs: "Target morpheme category is one of these.",
    hasTag: "Target morpheme has this tag.",
    lacksTag: "Target morpheme does not have this tag.",
    hasBatchim: "Target stem does or does not end with batchim.",
    finalBatchimIs: "Target stem ends with one of these final consonants.",
    finalBatchimIsNot: "Target stem does not end with these final consonants.",
    baseEndsWith: "Current target text ends with one of these strings.",
    stemEndsWith: "Target text without 다 ends with one of these strings.",
};

const generator = new EngineGenerator(
    "enginePageGenerator",
    "Generator used by the Engine practice page."
);

function splitCsv(value: string) {
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
}

function uniqueSorted(values: string[]) {
    return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function parseOptionalNumber(value: string): number | null {
    const trimmedValue = value.trim();

    if (trimmedValue === "") {
        return null;
    }

    const numericValue = Number(trimmedValue);

    return Number.isFinite(numericValue) ? numericValue : null;
}

function configValues(configLists: ConfigListMap, listName: string, currentValue?: string) {
    return uniqueSorted([
        ...(configLists[listName] ?? []),
        ...(currentValue ? [currentValue] : []),
    ]);
}

function getInitialConfigLists(
    patterns: EnginePattern[],
    morphemes: EngineMorpheme[],
    alterationDefinitions: EngineAlterationDefinition[]
): ConfigListMap {
    const constructionTypes = new Set<string>();
    const slotRoles = new Set<string>();
    const morphemeCategories = new Set<string>();
    const numericCategories = new Set<string>();
    const tags = new Set<string>();

    for (const morpheme of morphemes) {
        morphemeCategories.add(morpheme.getCategory());
        morpheme.getTags().forEach((tag) => tags.add(tag));

        if (morpheme.getNumberSystem() !== null || morpheme.getNumericValue() !== null) {
            numericCategories.add(morpheme.getCategory());
        }
    }

    for (const pattern of patterns) {
        constructionTypes.add(pattern.getConstructionType());
        pattern.getTags().forEach((tag) => tags.add(tag));

        for (const slot of pattern.getSlots()) {
            slotRoles.add(slot.getRole());
            morphemeCategories.add(slot.getCategory());
            slot.getAllowedTags().forEach((tag) => tags.add(tag));
            slot.getBlockedTags().forEach((tag) => tags.add(tag));

            if (
                slot.getRequiredNumberSystem() !== null ||
                slot.getMinNumericValue() !== null ||
                slot.getMaxNumericValue() !== null
            ) {
                numericCategories.add(slot.getCategory());
            }
        }
    }

    for (const alterationDefinition of alterationDefinitions) {
        for (const rule of alterationDefinition.rules) {
            for (const condition of rule.conditions) {
                if (condition.type === "hasTag" || condition.type === "lacksTag") {
                    tags.add(condition.value);
                }
            }
        }
    }

    return {
        constructionTypes: [...constructionTypes].sort(),
        slotRoles: [...slotRoles].sort(),
        morphemeCategories: [...morphemeCategories].sort(),
        /* Derived from whatever actually carries a number rather than hardcoded, since
        categories are data the user writes. Seeded only when nothing does, so a fresh config
        still has somewhere to put its first counted noun. */
        numericCategories: numericCategories.size > 0
            ? [...numericCategories].sort()
            : [...seedNumericCategories],
        tags: [...tags].sort(),
    };
}

/* A config saved before this list existed has no entry for it, and the numeric fields key off
it. Deriving one from the saved data keeps those fields visible wherever they are already in
use, instead of hiding values that are still filtering generation. */
function withNumericCategories(
    configLists: ConfigListMap,
    patterns: EnginePattern[],
    morphemes: EngineMorpheme[],
    alterationDefinitions: EngineAlterationDefinition[]
): ConfigListMap {
    if (configLists.numericCategories !== undefined) {
        return configLists;
    }

    return {
        ...configLists,
        numericCategories: getInitialConfigLists(
            patterns,
            morphemes,
            alterationDefinitions
        ).numericCategories,
    };
}

/* Number system and numeric value only describe a counted word, so they are shown for the
categories that use them plus any record already holding a value. That second half keeps one
guarantee: if the field is not on screen, it is not set, so nothing can filter invisibly. */
function shouldShowNumericFields(
    configLists: ConfigListMap,
    category: string,
    hasExistingValue: boolean
): boolean {
    return hasExistingValue || (configLists.numericCategories ?? []).includes(category);
}

function createSlotForm(index: number): SlotFormState {
    return {
        formId: `slot-${Date.now()}-${index}`,
        id: "",
        kind: "morpheme",
        literalKorean: "",
        literalEnglish: "",
        category: "",
        role: "",
        isRequired: true,
        allowedMorphemeIds: [],
        allowedTags: [],
        blockedTags: [],
        chanceToInclude: "1",
        linkedSlotId: "",
        requiresSlotId: "",
        excludedBySlotId: "",
        differentFromSlotId: "",
        fallbackMorphemeId: "",
        alterationDefinitionIds: [],
        requiredNumberSystem: "",
        minNumericValue: "",
        maxNumericValue: "",
        notes: "",
        learnerNote: "",
        learnerNotesByMorphemeId: {},
    };
}

/* Form state is the one slot shape that genuinely differs, because every input hands back a
string. These two functions are the whole boundary: saved slots and template slots are the same
field bag now, so both directions convert once rather than once per source. */
function slotFieldsToForm(fields: EngineSlotInput, formId: string): SlotFormState {
    return {
        formId,
        id: fields.id,
        kind: fields.kind ?? "morpheme",
        literalKorean: fields.literalKorean ?? "",
        literalEnglish: fields.literalEnglish ?? "",
        category: fields.category ?? "",
        role: fields.role ?? "",
        isRequired: fields.isRequired ?? true,
        allowedMorphemeIds: fields.allowedMorphemeIds ?? [],
        allowedTags: fields.allowedTags ?? [],
        blockedTags: fields.blockedTags ?? [],
        chanceToInclude: String(fields.chanceToInclude ?? 1),
        linkedSlotId: fields.linkedSlotId ?? "",
        requiresSlotId: fields.requiresSlotId ?? "",
        excludedBySlotId: fields.excludedBySlotId ?? "",
        differentFromSlotId: fields.differentFromSlotId ?? "",
        fallbackMorphemeId: fields.fallbackMorphemeId ?? "",
        alterationDefinitionIds: fields.alterationDefinitionIds ?? [],
        requiredNumberSystem: fields.requiredNumberSystem ?? "",
        minNumericValue: fields.minNumericValue == null ? "" : String(fields.minNumericValue),
        maxNumericValue: fields.maxNumericValue == null ? "" : String(fields.maxNumericValue),
        notes: fields.notes ?? "",
        learnerNote: fields.learnerNote ?? "",
        learnerNotesByMorphemeId: { ...(fields.learnerNotesByMorphemeId ?? {}) },
    };
}

function slotToForm(slot: EngineSlot, index: number): SlotFormState {
    return slotFieldsToForm(slot.toFields(), `${slot.getId()}-${index}`);
}

function slotFromForm(slot: SlotFormState) {
    return new EngineSlot(patternTemplateSlotFromForm(slot));
}

function patternTemplateSlotToForm(slot: EngineSlotInput, index: number): SlotFormState {
    return slotFieldsToForm(slot, `${slot.id || "template-slot"}-${Date.now()}-${index}`);
}

function patternTemplateSlotFromForm(slot: SlotFormState): EngineSlotFields {
    return {
        id: slot.id.trim(),
        kind: slot.kind,
        literalKorean: slot.literalKorean,
        literalEnglish: slot.literalEnglish,
        category: slot.category.trim(),
        role: slot.role.trim(),
        isRequired: slot.isRequired,
        allowedMorphemeIds: slot.allowedMorphemeIds,
        allowedTags: slot.allowedTags,
        blockedTags: slot.blockedTags,
        chanceToInclude: Number(slot.chanceToInclude) || 1,
        linkedSlotId: slot.linkedSlotId.trim() || null,
        requiresSlotId: slot.requiresSlotId.trim() || null,
        excludedBySlotId: slot.excludedBySlotId.trim() || null,
        differentFromSlotId: slot.differentFromSlotId.trim() || null,
        fallbackMorphemeId: slot.fallbackMorphemeId.trim() || null,
        alterationDefinitionIds: slot.alterationDefinitionIds,
        requiredNumberSystem: slot.requiredNumberSystem || null,
        minNumericValue: parseOptionalNumber(slot.minNumericValue),
        maxNumericValue: parseOptionalNumber(slot.maxNumericValue),
        notes: slot.notes.trim(),
        learnerNote: slot.learnerNote.trim(),
        learnerNotesByMorphemeId: slot.learnerNotesByMorphemeId,
    };
}

function getAlterationConditionTypes(rules: EngineAlterationRule[]) {
    return uniqueSorted(rules.flatMap((rule) =>
        rule.conditions.map((condition) => condition.type)
    ));
}

function getAlterationOperationTypes(rules: EngineAlterationRule[]) {
    return uniqueSorted(rules.flatMap((rule) =>
        rule.operations.map((operation) => operation.type)
    ));
}

function getAlterationDefaultTarget(rules: EngineAlterationRule[]) {
    const firstOperationTarget = rules
        .flatMap((rule) => rule.operations)
        .find((operation) => operation.target !== undefined)?.target;

    if (firstOperationTarget !== undefined) {
        return firstOperationTarget;
    }

    return rules
        .flatMap((rule) => rule.conditions)
        .find((condition) => condition.target !== undefined)?.target ?? "currentSlot";
}

function cloneAlterationRules(rules: EngineAlterationRule[]) {
    return structuredClone(rules);
}

/* Templates hand their arrays and objects out by reference, and so do the engine classes. A
template loaded into a form therefore used to share structure with the stored template, so
editing the form could reach back and rewrite the template it came from — and saving two
templates from one form left both pointing at the same arrays.

Every crossing of the template boundary goes through here, in both directions. Only plain data
is ever passed: field bags, rule objects and string lists, never a class instance. */
function deepCopy<T>(value: T): T {
    return structuredClone(value);
}

function createRule(index: number): EngineAlterationRule {
    return {
        id: `rule-${index + 1}`,
        priority: index + 1,
        conditions: [],
        operations: [],
        notes: "",
    };
}

/* Reads a morpheme the way the alteration rules read it, so the editor shows the conclusion the
engine will actually reach rather than asking anyone to assert it. A predicate is measured by
its stem, which is why 먹다 has a batchim even though the word ends in a vowel. */
function describeBatchim(korean: string): string {
    const trimmedKorean = korean.trim();

    if (trimmedKorean === "") {
        return "Enter Korean to see this.";
    }

    const stem = getPredicateStem(trimmedKorean);
    const batchim = getStemBatchim(trimmedKorean);
    const stemNote = stem === trimmedKorean ? "" : ` (stem ${stem})`;

    if (batchim === null) {
        return `None — ends on a vowel${stemNote}`;
    }

    return `${batchim}${stemNote}`;
}

function createCondition(): EngineAlterationCondition {
    return {
        target: "currentSlot",
        type: "hasBatchim",
        value: true,
    };
}

function createOperation(): EngineAlterationOperation {
    return {
        target: "currentSlot",
        type: "append",
        value: "",
    };
}

function normalizeCondition(condition: EngineAlterationCondition, type: AlterationConditionType): EngineAlterationCondition {
    const target = condition.target;

    switch (type) {
        case "categoryIs":
            return { target, type, values: "values" in condition ? condition.values : [] };
        case "hasTag":
        case "lacksTag":
            return { target, type, value: "value" in condition && typeof condition.value === "string" ? condition.value : "" };
        case "hasBatchim":
            return { target, type, value: "value" in condition && typeof condition.value === "boolean" ? condition.value : true };
        case "finalBatchimIs":
        case "finalBatchimIsNot":
        case "baseEndsWith":
        case "stemEndsWith":
            return { target, type, values: "values" in condition ? condition.values : [] };
    }
}

function normalizeOperation(operation: EngineAlterationOperation, type: AlterationOperationType): EngineAlterationOperation {
    const target = operation.target;

    switch (type) {
        case "set":
        case "removeEnding":
        case "append":
        case "attachFinalConsonant":
            return { target, type, value: "value" in operation ? operation.value ?? "" : "" };
        case "replaceEnding":
        case "replaceFinalBatchim":
            return {
                target,
                type,
                from: "from" in operation ? operation.from : "",
                to: "to" in operation ? operation.to : "",
            };
        case "removeFinalBatchim":
            return { target, type, value: "value" in operation ? operation.value : "" };
        case "applyAEO":
            return { target, type, suffix: "suffix" in operation ? operation.suffix : "" };
    }
}

/* The provider sits above the workspace rather than in App, because confirmation is wanted on
this page's destructive controls and nowhere else yet. Every delete below — including the ones
inside the editor modals — resolves through this one dialog. */
export default function EnginePage() {
    return (
        <ConfirmDialogProvider>
            <EngineWorkspace />
        </ConfirmDialogProvider>
    );
}

function EngineWorkspace() {
    const [mainTab, setMainTab] = useState<MainTab>("practice");
    const [configTab, setConfigTab] = useState<ConfigTab>("patterns");
    const [selectedProfileId, setSelectedProfileId] = useState("");
    const [selectedPatternId, setSelectedPatternId] = useState("random");
    const [outputs, setOutputs] = useState<EngineOutputView[]>([]);
    const [inspectedOutputId, setInspectedOutputId] = useState<string | null>(null);
    const [outputsJson, setOutputsJson] = useState<string | null>(null);
    const [hasCopiedOutputsJson, setHasCopiedOutputsJson] = useState(false);
    const [isRevealed, setIsRevealed] = useState(false);
    const [configSearch, setConfigSearch] = useState("");
    const [collapsedItems, setCollapsedItems] = useState<Record<string, boolean>>({});
    const [editorModal, setEditorModal] = useState<EditorModal>(null);
    const [patterns, setPatterns] = useState(() => [...engineStructureTestData.getPatterns()]);
    const [morphemes, setMorphemes] = useState(() => [...engineStructureTestData.getMorphemes()]);
    const [alterationDefinitions, setAlterationDefinitions] = useState(() => [...defaultEngineAlterationDefinitions]);
    const [generationProfiles, setGenerationProfiles] = useState(() => [...engineStructureTestData.getGenerationProfiles()]);
    const [naturalnessTags, setNaturalnessTags] = useState(() => [...engineStructureTestData.getNaturalnessTags()]);
    const [variantGroups, setVariantGroups] = useState<EngineVariantOptions>(() =>
        ({ ...engineStructureTestData.getVariantGroups() })
    );
    const [variationControl, setVariationControl] = useState(() => engineStructureTestData.getVariationControl());
    const [morphemeTemplates, setMorphemeTemplates] = useState(() => [...engineStructureTestData.getMorphemeTemplates()]);
    const [patternTemplates, setPatternTemplates] = useState(() => [...engineStructureTestData.getPatternTemplates()]);
    const [alterationTemplates, setAlterationTemplates] = useState(() => [...engineStructureTestData.getAlterationTemplates()]);
    const [constructionTemplates, setConstructionTemplates] = useState(() => [...engineStructureTestData.getConstructionTemplates()]);
    const [configLists, setConfigLists] = useState<ConfigListMap>(() =>
        getInitialConfigLists(
            engineStructureTestData.getPatterns(),
            engineStructureTestData.getMorphemes(),
            defaultEngineAlterationDefinitions
        )
    );
    const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>("loading");
    const [persistenceError, setPersistenceError] = useState("");
    const [storageReport, setStorageReport] = useState<EngineConfigStorageReport | null>(null);
    const hasLoadedEngineConfig = useRef(false);

    const normalizedConfigSearch = configSearch.trim().toLowerCase();

    useEffect(() => {
        let isCancelled = false;

        async function loadEngineConfig() {
            const user = auth.currentUser;

            if (!user) {
                setPersistenceStatus("error");
                setPersistenceError("No signed-in user found for Engine persistence.");
                return;
            }

            try {
                setPersistenceStatus("loading");
                const savedConfig = await fetchEngineConfig(user.uid);

                if (isCancelled) return;

                if (savedConfig !== null) {
                    setPatterns(savedConfig.patterns);
                    setMorphemes(savedConfig.morphemes);
                    setAlterationDefinitions(savedConfig.alterationDefinitions);
                    setGenerationProfiles(savedConfig.generationProfiles.length > 0
                        ? savedConfig.generationProfiles
                        : [...engineStructureTestData.getGenerationProfiles()]
                    );
                    setNaturalnessTags(savedConfig.naturalnessTags.length > 0
                        ? savedConfig.naturalnessTags
                        : [...engineStructureTestData.getNaturalnessTags()]
                    );
                    setVariantGroups(Object.keys(savedConfig.variantGroups).length > 0
                        ? savedConfig.variantGroups
                        : { ...engineStructureTestData.getVariantGroups() }
                    );
                    setVariationControl(savedConfig.variationControl);
                    setMorphemeTemplates(savedConfig.morphemeTemplates.length > 0
                        ? savedConfig.morphemeTemplates
                        : [...engineStructureTestData.getMorphemeTemplates()]
                    );
                    setPatternTemplates(savedConfig.patternTemplates.length > 0
                        ? savedConfig.patternTemplates
                        : [...engineStructureTestData.getPatternTemplates()]
                    );
                    setAlterationTemplates(savedConfig.alterationTemplates.length > 0
                        ? savedConfig.alterationTemplates
                        : [...engineStructureTestData.getAlterationTemplates()]
                    );
                    setConstructionTemplates(savedConfig.constructionTemplates.length > 0
                        ? savedConfig.constructionTemplates
                        : [...engineStructureTestData.getConstructionTemplates()]
                    );
                    setConfigLists(withNumericCategories(
                        savedConfig.configLists,
                        savedConfig.patterns,
                        savedConfig.morphemes,
                        savedConfig.alterationDefinitions
                    ));
                }

                hasLoadedEngineConfig.current = true;
                setPersistenceError("");

                if (savedConfig === null) {
                    setPersistenceStatus("saving");
                    await saveEngineConfig(user.uid, {
                        patterns,
                        morphemes,
                        alterationDefinitions,
                        generationProfiles,
                        naturalnessTags,
                        variantGroups,
                        variationControl,
                        morphemeTemplates,
                        patternTemplates,
                        alterationTemplates,
                        constructionTemplates,
                        configLists,
                    });

                    if (isCancelled) return;
                }

                setPersistenceStatus("saved");
            } catch (error) {
                console.error("Failed to load Engine config:", error);
                setPersistenceStatus("error");
                setPersistenceError("Failed to load Engine config from Firebase.");
            }
        }

        loadEngineConfig().catch((error) => {
            console.error("Failed to load Engine config:", error);
            setPersistenceStatus("error");
            setPersistenceError("Failed to load Engine config from Firebase.");
        });

        return () => {
            isCancelled = true;
        };
    }, []);

    /* The editor's state gathered back into the one shape persistence and Import/Export both
    speak, so autosave and the transfer panel cannot drift apart on which lists count as config. */
    const enginePayload = useMemo<EngineConfigPayload>(() => ({
        patterns,
        morphemes,
        alterationDefinitions,
        generationProfiles,
        naturalnessTags,
        variantGroups,
        variationControl,
        morphemeTemplates,
        patternTemplates,
        alterationTemplates,
        constructionTemplates,
        configLists,
    }), [alterationDefinitions, alterationTemplates, configLists, constructionTemplates, morphemeTemplates, morphemes, naturalnessTags, patternTemplates, patterns, generationProfiles, variantGroups, variationControl]);

    useEffect(() => {
        if (!hasLoadedEngineConfig.current) return;

        const user = auth.currentUser;
        if (!user) return;

        setPersistenceStatus("saving");

        const saveTimeout = window.setTimeout(() => {
            /* Measured with each save rather than each render: it serializes the whole config. */
            setStorageReport(measureEngineConfig(user.uid, enginePayload));

            saveEngineConfig(user.uid, enginePayload)
                .then(() => {
                    setPersistenceStatus("saved");
                    setPersistenceError("");
                })
                .catch((error) => {
                    console.error("Failed to save Engine config:", error);
                    setPersistenceStatus("error");
                    setPersistenceError(error instanceof EngineConfigSaveError
                        ? error.message
                        : "Failed to save Engine config to Firebase.");
                });
        }, 600);

        return () => window.clearTimeout(saveTimeout);
    }, [enginePayload]);

    /* An import hands back a whole payload rather than a diff, so it lands through the same
    setters any editor uses and the debounced autosave persists it like any other edit. */
    function applyImportedConfig(next: EngineConfigPayload) {
        setPatterns(next.patterns);
        setMorphemes(next.morphemes);
        setAlterationDefinitions(next.alterationDefinitions);
        setGenerationProfiles(next.generationProfiles);
        setNaturalnessTags(next.naturalnessTags);
        setVariantGroups(next.variantGroups);
        setMorphemeTemplates(next.morphemeTemplates);
        setPatternTemplates(next.patternTemplates);
        setAlterationTemplates(next.alterationTemplates);
        setConstructionTemplates(next.constructionTemplates);
        setConfigLists(next.configLists);
    }

    const activeStructure = useMemo(() => new EngineStructure(
        "editableEngineStructure",
        morphemes,
        patterns,
        true,
        "Editable engine structure for local Engine page configuration.",
        generationProfiles,
        naturalnessTags,
        variationControl,
        morphemeTemplates,
        patternTemplates,
        alterationTemplates,
        constructionTemplates,
        variantGroups
    ), [alterationTemplates, constructionTemplates, morphemeTemplates, morphemes, naturalnessTags, patternTemplates, patterns, generationProfiles, variantGroups, variationControl]);

    const filteredPatterns = useMemo(() => {
        if (normalizedConfigSearch === "") return patterns;

        return patterns.filter((pattern) =>
            pattern.getId().toLowerCase().includes(normalizedConfigSearch) ||
            pattern.getTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch))
        );
    }, [normalizedConfigSearch, patterns]);

    const filteredMorphemes = useMemo(() => {
        if (normalizedConfigSearch === "") return morphemes;

        return morphemes.filter((morpheme) =>
            morpheme.getKorean().toLowerCase().includes(normalizedConfigSearch) ||
            morpheme.getEnglish().toLowerCase().includes(normalizedConfigSearch) ||
            morpheme.getTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch))
        );
    }, [morphemes, normalizedConfigSearch]);

    const filteredAlterationDefinitions = useMemo(() => {
        if (normalizedConfigSearch === "") return alterationDefinitions;

        return alterationDefinitions.filter((definition) =>
            definition.label.toLowerCase().includes(normalizedConfigSearch) ||
            definition.korean.toLowerCase().includes(normalizedConfigSearch)
        );
    }, [alterationDefinitions, normalizedConfigSearch]);

    const filteredGenerationProfiles = useMemo(() => {
        if (normalizedConfigSearch === "") return generationProfiles;

        return generationProfiles.filter((profile) =>
            profile.getId().toLowerCase().includes(normalizedConfigSearch) ||
            profile.getKind().toLowerCase().includes(normalizedConfigSearch) ||
            Object.values(profile.getVariants()).flat().some((value) => value.toLowerCase().includes(normalizedConfigSearch)) ||
            profile.getPreferredTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch)) ||
            profile.getPreferredPatternTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch)) ||
            profile.getPreferredNaturalnessTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch))
        );
    }, [normalizedConfigSearch, generationProfiles]);

    const visibleConfigLists = useMemo(() => {
        return Object.entries(configLists).map(([listName, values]) => {
            if (listName !== "tags" || normalizedConfigSearch === "") {
                return [listName, values] as const;
            }

            return [
                listName,
                values.filter((tag) => tag.toLowerCase().includes(normalizedConfigSearch)),
            ] as const;
        });
    }, [configLists, normalizedConfigSearch]);

    /* Slot locks key off a known pattern — a lock names a slot id, which holds nothing across
    patterns that do not share it — so they only apply once one is picked. Hide is presentational
    and masks whatever came out, so it reads the control either way. */
    function handleGenerate() {
        const activeLockedSlotIds = isRandomPatternSelected ? [] : variationControl.getLockedSlotIds();

        const output = isRandomPatternSelected
            ? generator.generateFromStructure(activeStructure, alterationDefinitions, selectedProfileId || undefined)
            : generator.generateFromPatternId(
                activeStructure,
                selectedPatternId,
                alterationDefinitions,
                buildLockedSlotMorphemeIds(activeLockedSlotIds),
                selectedProfileId || undefined
            );

        if (output === null) return;

        /* A random generation only says which pattern it landed on afterwards, so the
        construction type is read back by id. Recorded now rather than looked up when the row is
        opened, because the pattern can be edited or deleted while its outputs are still listed. */
        const generatedPatternId = output.getPatternId();
        const generatedPattern = patterns.find((pattern) => pattern.getId() === generatedPatternId) ?? null;

        setIsRevealed(false);
        setOutputs((currentOutputs) => [
            {
                id: output.getId(),
                korean: output.getKorean(),
                english: output.getEnglish(),
                patternId: generatedPatternId,
                constructionType: generatedPattern?.getConstructionType() ?? "",
                isComplete: output.getIsComplete(),
                activeVariants: output.getActiveVariants(),
                slotDetails: output.getSlotDetails(),
                resolvedSlotMorphemeIds: output.getResolvedSlotMorphemeIds(),
                hiddenSide: resolveHiddenSide(variationControl.getHideMode()),
            },
            ...currentOutputs,
        ].slice(0, 12));
    }

    /* Opening a row reveals it. The newest output is masked while it is being drilled, and a
    detail view that showed the answer while the panel above it still said • • • would defeat the
    drill silently; clicking the row is a deliberate ask to see the sentence, so it counts as one. */
    function inspectOutput(outputId: string) {
        if (outputId === latestOutput?.id) {
            setIsRevealed(true);
        }

        setInspectedOutputId(outputId);
    }

    function showOutputsJson() {
        setOutputsJson(stringifyOutputLogFile(buildOutputLogFile(outputs)));
        setHasCopiedOutputsJson(false);
    }

    async function copyOutputsJson() {
        if (outputsJson === null) return;

        try {
            await navigator.clipboard.writeText(outputsJson);
            setHasCopiedOutputsJson(true);
        } catch {
            /* Clipboard access can be refused; the textarea is selectable either way. */
            setHasCopiedOutputsJson(false);
        }
    }

    /* Locks pin a slot to whatever it resolved to on the previous output, so a slot that has
    not been generated yet stays free rather than blocking generation. */
    function buildLockedSlotMorphemeIds(lockedSlotIds: string[]): Record<string, string> {
        if (latestOutput === null) {
            return {};
        }

        const lockedEntries = lockedSlotIds
            .map((slotId) => [slotId, latestOutput.resolvedSlotMorphemeIds[slotId]] as const)
            .filter((entry): entry is readonly [string, string] => entry[1] !== undefined);

        return Object.fromEntries(lockedEntries);
    }

    function toggleLockedSlot(slotId: string) {
        const currentLockedSlotIds = variationControl.getLockedSlotIds();

        updatePracticeVariationControl({
            lockedSlotIds: currentLockedSlotIds.includes(slotId)
                ? currentLockedSlotIds.filter((lockedSlotId) => lockedSlotId !== slotId)
                : [...currentLockedSlotIds, slotId],
        });
    }

    function toggleCollapsed(itemId: string) {
        setCollapsedItems((currentItems) => ({
            ...currentItems,
            [itemId]: !currentItems[itemId],
        }));
    }

    function isCollapsed(itemId: string) {
        return collapsedItems[itemId] ?? false;
    }

    function upsertPattern(pattern: EnginePattern, originalId?: string) {
        setPatterns((currentPatterns) => {
            if (originalId === undefined) {
                return [pattern, ...currentPatterns];
            }

            return currentPatterns.map((item) =>
                item.getId() === originalId ? pattern : item
            );
        });
        setEditorModal(null);
    }

    function upsertMorpheme(morpheme: EngineMorpheme, originalId?: string) {
        setMorphemes((currentMorphemes) => {
            if (originalId === undefined) {
                return [morpheme, ...currentMorphemes];
            }

            return currentMorphemes.map((item) =>
                item.getId() === originalId ? morpheme : item
            );
        });
        setEditorModal(null);
    }

    function upsertAlterationDefinition(definition: EngineAlterationDefinition, originalId?: string) {
        setAlterationDefinitions((currentDefinitions) => {
            if (originalId === undefined) {
                return [definition, ...currentDefinitions];
            }

            return currentDefinitions.map((item) =>
                item.id === originalId ? definition : item
            );
        });
        setEditorModal(null);
    }

    function upsertGenerationProfile(generationProfile: EngineGenerationProfile, originalId?: string) {
        setGenerationProfiles((currentProfiles) => {
            if (originalId === undefined) {
                return [generationProfile, ...currentProfiles];
            }

            return currentProfiles.map((item) =>
                item.getId() === originalId ? generationProfile : item
            );
        });
        setEditorModal(null);
    }

    function updatePracticeVariationControl(updates: Partial<VariationControlFormState>) {
        setVariationControl((currentControl) => new EngineVariationControl(
            currentControl.getId(),
            updates.hideMode ?? currentControl.getHideMode(),
            updates.lockedSlotIds ?? currentControl.getLockedSlotIds(),
            updates.isEnabled ?? currentControl.getIsEnabled(),
            updates.notes ?? currentControl.getNotes()
        ));
    }

    function upsertPatternTemplate(payload: PatternTemplateSavePayload) {
        setPatternTemplates((currentTemplates) => {
            if (payload.originalPatternTemplateId === undefined) {
                return [payload.patternTemplate, ...currentTemplates.filter((template) =>
                    template.getId() !== payload.patternTemplate.getId()
                )];
            }

            return currentTemplates.map((template) =>
                template.getId() === payload.originalPatternTemplateId ? payload.patternTemplate : template
            );
        });

        setConstructionTemplates((currentTemplates) => {
            if (payload.originalConstructionTemplateId === undefined) {
                return [payload.constructionTemplate, ...currentTemplates.filter((template) =>
                    template.getId() !== payload.constructionTemplate.getId()
                )];
            }

            return currentTemplates.map((template) =>
                template.getId() === payload.originalConstructionTemplateId ? payload.constructionTemplate : template
            );
        });
    }

    /* Templates could be created and silently overwritten but never removed, and construction
    templates were written as a side effect of saving a pattern template without ever being
    shown. Deleting one only removes the template: patterns and morphemes already built from it
    are independent copies and are untouched. */
    function deletePatternTemplate(templateId: string) {
        setPatternTemplates((currentTemplates) =>
            currentTemplates.filter((template) => template.getId() !== templateId)
        );
    }

    function deleteConstructionTemplate(templateId: string) {
        setConstructionTemplates((currentTemplates) =>
            currentTemplates.filter((template) => template.getId() !== templateId)
        );
    }

    function deleteMorphemeTemplate(templateId: string) {
        setMorphemeTemplates((currentTemplates) =>
            currentTemplates.filter((template) => template.getId() !== templateId)
        );
    }

    function deleteAlterationTemplate(templateId: string) {
        setAlterationTemplates((currentTemplates) =>
            currentTemplates.filter((template) => template.getId() !== templateId)
        );
    }

    function upsertMorphemeTemplate(payload: MorphemeTemplateSavePayload) {
        setMorphemeTemplates((currentTemplates) => {
            if (payload.originalMorphemeTemplateId === undefined) {
                return [payload.morphemeTemplate, ...currentTemplates.filter((template) =>
                    template.getId() !== payload.morphemeTemplate.getId()
                )];
            }

            return currentTemplates.map((template) =>
                template.getId() === payload.originalMorphemeTemplateId ? payload.morphemeTemplate : template
            );
        });
    }

    function upsertAlterationTemplate(payload: AlterationTemplateSavePayload) {
        setAlterationTemplates((currentTemplates) => {
            if (payload.originalAlterationTemplateId === undefined) {
                return [payload.alterationTemplate, ...currentTemplates.filter((template) =>
                    template.getId() !== payload.alterationTemplate.getId()
                )];
            }

            return currentTemplates.map((template) =>
                template.getId() === payload.originalAlterationTemplateId ? payload.alterationTemplate : template
            );
        });
    }

    function addConfigListValue(listName: string, value: string) {
        setConfigLists((currentLists) => ({
            ...currentLists,
            [listName]: uniqueSorted([...(currentLists[listName] ?? []), value]),
        }));
    }

    function renameConfigListValue(listName: string, originalValue: string, nextValue: string) {
        setConfigLists((currentLists) => ({
            ...currentLists,
            [listName]: uniqueSorted((currentLists[listName] ?? []).map((value) =>
                value === originalValue ? nextValue : value
            )),
        }));
    }

    function deleteConfigListValue(listName: string, valueToDelete: string) {
        setConfigLists((currentLists) => ({
            ...currentLists,
            [listName]: uniqueSorted((currentLists[listName] ?? []).filter((value) => value !== valueToDelete)),
        }));
    }

    function addVariantGroup(groupName: string) {
        setVariantGroups((currentGroups) => currentGroups[groupName] !== undefined
            ? currentGroups
            : { ...currentGroups, [groupName]: [] }
        );
    }

    /* Removing an axis from the vocabulary does not reach into the definitions and profiles that
    claim it — they keep their values, and the editor keeps showing a control for the group so it
    can be cleared deliberately rather than by deleting the list out from under it. */
    function deleteVariantGroup(groupName: string) {
        setVariantGroups((currentGroups) => Object.fromEntries(
            Object.entries(currentGroups).filter(([group]) => group !== groupName)
        ));
    }

    function addVariantGroupValue(groupName: string, value: string) {
        setVariantGroups((currentGroups) => ({
            ...currentGroups,
            [groupName]: uniqueSorted([...(currentGroups[groupName] ?? []), value]),
        }));
    }

    function renameVariantGroupValue(groupName: string, originalValue: string, nextValue: string) {
        setVariantGroups((currentGroups) => ({
            ...currentGroups,
            [groupName]: uniqueSorted((currentGroups[groupName] ?? []).map((value) =>
                value === originalValue ? nextValue : value
            )),
        }));
    }

    function deleteVariantGroupValue(groupName: string, valueToDelete: string) {
        setVariantGroups((currentGroups) => ({
            ...currentGroups,
            [groupName]: (currentGroups[groupName] ?? []).filter((value) => value !== valueToDelete),
        }));
    }

    const latestOutput = outputs[0] ?? null;
    /* Looked up by id rather than held as an object, so the row and the open dialog can never
    disagree about what they are showing. */
    const inspectedOutput = outputs.find((output) => output.id === inspectedOutputId) ?? null;
    const isRandomPatternSelected = selectedPatternId === "random";
    const selectedPattern = patterns.find((pattern) => pattern.getId() === selectedPatternId) ?? null;
    const selectedPatternSlots = selectedPattern?.getSlots() ?? [];
    /* A literal has exactly one possible value, so there is nothing for a lock to hold. Its
    checkbox would be inert: locking reads the previous generation's morpheme ids, and a
    literal never records one. */
    const lockableSlots = selectedPatternSlots.filter((slot) => !slot.getIsLiteral());
    const lockedSlotIds = variationControl.getLockedSlotIds();
    const isSentenceHidden = latestOutput !== null && latestOutput.hiddenSide !== null && !isRevealed;

    return (
        <main className={`page ${styles.page}`}>
            <section className={styles.headerBand}>
                <div>
                    <h1 className={styles.title}>Engine</h1>
                    <p className={styles.description}>
                        Build sentence patterns, morpheme pools, and rule-driven Korean alterations.
                    </p>
                    <p className={persistenceStatus === "error" ? styles.persistenceError : styles.persistenceStatus}>
                        Firebase: {getPersistenceLabel(persistenceStatus)}
                        {persistenceError ? ` - ${persistenceError}` : ""}
                    </p>
                    {storageReport && <StorageUsage report={storageReport} />}
                </div>

                <div className={styles.summaryGrid}>
                    <Metric label="Patterns" value={patterns.length} />
                    <Metric label="Morphemes" value={morphemes.length} />
                    <Metric label="Rules" value={alterationDefinitions.length} />
                </div>
            </section>

            <nav className={styles.mainTabs} aria-label="Engine sections">
                <button type="button" className={mainTab === "practice" ? styles.activeTab : styles.tab} onClick={() => setMainTab("practice")}>
                    Practice
                </button>
                <button type="button" className={mainTab === "config" ? styles.activeTab : styles.tab} onClick={() => setMainTab("config")}>
                    Config
                </button>
            </nav>

            {mainTab === "practice" ? (
                <section className={styles.practiceLayout}>
                    <div className={styles.practiceControls}>
                        <div className={styles.fieldGroup}>
                            <label htmlFor="engine-pattern-select">Pattern</label>
                            <select id="engine-pattern-select" value={selectedPatternId} onChange={(event) => setSelectedPatternId(event.target.value)}>
                                <option value="random">Random enabled pattern</option>
                                {patterns.map((pattern) => (
                                    <option key={pattern.getId()} value={pattern.getId()}>
                                        {pattern.getId()}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button type="button" className={styles.primaryButton} onClick={handleGenerate}>
                            Generate
                        </button>
                    </div>

                    <section className={styles.practiceVariationPanel}>
                        <div className={styles.practiceVariationHeader}>
                            <div>
                                <strong>Variation Controls</strong>
                                <span>Generation-time knobs for shaping the next output.</span>
                            </div>
                        </div>
                        <div className={styles.variationControlGrid}>
                            {/* Without a profile the generator still rolls a speech level and a
                            tense from the config's variant groups, so the pronoun and the ending
                            agree; only the pattern pool is left unnarrowed. The profile reaches
                            random generation too, so it sits outside the pattern-specific branch
                            below — hiding the control while it still fed the generator made a
                            chosen profile look inert and a random run look stuck on one pattern. */}
                            <label className={styles.formField}>
                                Profile
                                <select value={selectedProfileId} onChange={(event) => setSelectedProfileId(event.target.value)}>
                                    <option value="">No profile — any speech level and tense</option>
                                    {generationProfiles.filter((profile) => profile.getIsEnabled()).map((profile) => (
                                        <option key={profile.getId()} value={profile.getId()}>
                                            {profile.getId()}{describeVariantOptions(profile.getVariants())}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {/* Masking a side is presentational, so it works on a random pattern
                            just as well as a chosen one — arguably better, since not knowing the
                            sentence is the point of the drill. */}
                            <label className={styles.formField}>
                                Hide
                                <select value={variationControl.getHideMode()} onChange={(event) => updatePracticeVariationControl({ hideMode: event.target.value as EngineHideMode })}>
                                    {hideModes.map((hideMode) => (
                                        <option key={hideMode} value={hideMode}>{hideModeLabels[hideMode]}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        {isRandomPatternSelected ? (
                            <p className={styles.emptyText}>
                                Choose a specific pattern to keep slots between generations.
                            </p>
                        ) : (
                            <>
                                {lockableSlots.length > 0 ? (
                                    <div className={styles.slotLockPanel}>
                                        <div className={styles.slotLockHeader}>
                                            <strong>Keep Slots</strong>
                                            <span className={styles.slotLockHint}>
                                                Checked slots hold their current value the next time you generate.
                                                A slot that is not in the current sentence has nothing to hold yet.
                                            </span>
                                        </div>
                                        <div className={styles.slotLockList}>
                                            {lockableSlots.map((slot) => {
                                                const slotId = slot.getId();
                                                const isSlotLocked = lockedSlotIds.includes(slotId);
                                                const resolvedMorphemeId = latestOutput?.resolvedSlotMorphemeIds[slotId];
                                                /* Locking reads the last generation, so a slot absent from it would
                                                pin nothing. An existing lock stays clickable either way, or a slot
                                                that dropped out could never be unchecked again. */
                                                const canToggleLock = resolvedMorphemeId !== undefined || isSlotLocked;

                                                return (
                                                    <label
                                                        key={slotId}
                                                        title={canToggleLock ? undefined : "Generate this slot first, then it can be kept."}
                                                        className={[
                                                            styles.slotLockChip,
                                                            isSlotLocked ? styles.slotLockChipActive : "",
                                                            canToggleLock ? "" : styles.slotLockChipInactive,
                                                        ].filter((className) => className !== "").join(" ")}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={isSlotLocked}
                                                            disabled={!canToggleLock}
                                                            onChange={() => toggleLockedSlot(slotId)}
                                                        />
                                                        <span className={styles.slotLockSlotId}>{slotId}</span>
                                                        {resolvedMorphemeId ? (
                                                            <span className={styles.slotLockValue}>{resolvedMorphemeId}</span>
                                                        ) : null}
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : null}
                            </>
                        )}
                    </section>

                    <section className={styles.outputPanel}>
                        {latestOutput ? (
                            <>
                                <div className={styles.outputMeta}>
                                    <span>{latestOutput.patternId}</span>
                                    <span className={latestOutput.isComplete ? styles.completeBadge : styles.incompleteBadge}>
                                        {latestOutput.isComplete ? "Complete" : "Incomplete"}
                                    </span>
                                </div>
                                <p className={styles.koreanOutput}>
                                    {isSentenceHidden && latestOutput.hiddenSide === "korean" ? "• • •" : latestOutput.korean}
                                </p>
                                <p className={styles.englishOutput}>
                                    {isSentenceHidden && latestOutput.hiddenSide === "english" ? "• • •" : latestOutput.english}
                                </p>
                                {latestOutput.hiddenSide !== null ? (
                                    <button
                                        type="button"
                                        className={styles.secondaryButton}
                                        onClick={() => setIsRevealed(true)}
                                        disabled={isRevealed}
                                    >
                                        {isRevealed ? "Revealed" : "Reveal"}
                                    </button>
                                ) : null}
                                {/* Resolved morpheme ids would give away a hidden sentence, and so
                                would a note naming the word it is about. */}
                                {isSentenceHidden ? null : (
                                    <>
                                        <div className={styles.resolvedGrid}>
                                            {Object.entries(latestOutput.resolvedSlotMorphemeIds).map(([slotId, morphemeId]) => (
                                                <span key={slotId}>{slotId}: {morphemeId}</span>
                                            ))}
                                        </div>
                                        <OutputLearnerNotes slotDetails={latestOutput.slotDetails} />
                                    </>
                                )}
                            </>
                        ) : (
                            <p className={styles.emptyText}>Generate a sentence to inspect the resolved output.</p>
                        )}
                    </section>

                    <section className={styles.historyList}>
                        <div className={styles.historyHeader}>
                            <h2>Recent Outputs</h2>
                            <button
                                type="button"
                                className={styles.secondaryButton}
                                disabled={outputs.length === 0}
                                onClick={showOutputsJson}
                            >
                                Export JSON
                            </button>
                        </div>
                        {outputs.length === 0 ? (
                            <p className={styles.emptyText}>No outputs yet.</p>
                        ) : (
                            outputs.map((output) => (
                                <button
                                    key={output.id}
                                    type="button"
                                    className={styles.outputRow}
                                    onClick={() => inspectOutput(output.id)}
                                >
                                    {/* The newest row is the sentence being drilled, so it stays masked until revealed. */}
                                    <span>
                                        {output.id === latestOutput?.id && isSentenceHidden && output.hiddenSide === "korean"
                                            ? "• • •"
                                            : output.korean}
                                    </span>
                                    <small>{output.patternId}</small>
                                </button>
                            ))
                        )}
                    </section>
                </section>
            ) : (
                <section className={styles.configLayout}>
                    <nav className={styles.configTabs} aria-label="Engine config sections">
                        {([
                            ["patterns", "Patterns"],
                            ["morphemes", "Morphemes"],
                            ["alterations", "Alteration Rules"],
                            ["vocabularies", "Config Lists"],
                            ["transfer", "Import / Export"],
                        ] as const).map(([id, label]) => (
                            <button key={id} type="button" className={configTab === id ? styles.activeConfigTab : styles.configTab} onClick={() => setConfigTab(id)}>
                                {label}
                            </button>
                        ))}
                    </nav>

                    {configTab !== "transfer" && (
                        <div className={styles.configSearch}>
                            <label htmlFor="engine-config-search">Search {configTab === "vocabularies" ? "Config Lists" : configTab}</label>
                            <input id="engine-config-search" type="text" value={configSearch} placeholder="Filter this config view..." onChange={(event) => setConfigSearch(event.target.value)} />
                        </div>
                    )}

                    {configTab === "patterns" && (
                        <section className={styles.configPanel}>
                            <div className={styles.editorToolbar}>
                                <button type="button" className={styles.primaryButton} onClick={() => setEditorModal({ kind: "pattern", mode: "add", pattern: null })}>
                                    Add Pattern
                                </button>
                            </div>
                            <div className={styles.itemGrid}>
                                {filteredPatterns.map((pattern) => (
                                    <article key={pattern.getId()} className={styles.itemCard}>
                                        <div className={styles.itemHeader}>
                                            <h3>{pattern.getId()}</h3>
                                            <span>{pattern.getConstructionType()}</span>
                                        </div>
                                        <TemplateWithSlotChips template={pattern.getKoreanTemplate()} className={styles.templateText} />
                                        <TemplateWithSlotChips template={pattern.getEnglishTemplate()} className={styles.mutedLine} />
                                        <div className={styles.chipRow}>
                                            {pattern.getTags().map((tag) => <span key={tag} className={styles.chip}>{tag}</span>)}
                                            {pattern.getSlots().map((slot) => (
                                                <span key={slot.getId()} className={styles.chip}>{slot.getId()} · {slot.getCategory()}</span>
                                            ))}
                                        </div>
                                        <CardActions
                                            itemLabel={`pattern ${pattern.getId()}`}
                                            onEdit={() => setEditorModal({ kind: "pattern", mode: "edit", pattern })}
                                            onDelete={() => setPatterns((currentPatterns) => currentPatterns.filter((item) => item.getId() !== pattern.getId()))}
                                        />
                                    </article>
                                ))}
                            </div>
                            {filteredPatterns.length === 0 && <p className={styles.emptyText}>No matching patterns.</p>}
                        </section>
                    )}

                    {configTab === "morphemes" && (
                        <section className={styles.configPanel}>
                            <div className={styles.editorToolbar}>
                                <button type="button" className={styles.primaryButton} onClick={() => setEditorModal({ kind: "morpheme", mode: "add", morpheme: null })}>
                                    Add Morpheme
                                </button>
                            </div>
                            <div className={styles.itemGrid}>
                                {filteredMorphemes.map((morpheme) => (
                                    <article key={morpheme.getId()} className={styles.itemCard}>
                                        <button type="button" className={styles.cardToggle} onClick={() => toggleCollapsed(`morpheme:${morpheme.getId()}`)} aria-expanded={!isCollapsed(`morpheme:${morpheme.getId()}`)}>
                                            <span>
                                                <strong>{morpheme.getKorean()}</strong>
                                                <small>{morpheme.getCategory()}</small>
                                            </span>
                                            <span>{isCollapsed(`morpheme:${morpheme.getId()}`) ? "Show" : "Hide"}</span>
                                        </button>
                                        {!isCollapsed(`morpheme:${morpheme.getId()}`) && (
                                            <>
                                                <p className={styles.mutedLine}>{morpheme.getEnglish()}</p>
                                                <div className={styles.chipRow}>
                                                    {morpheme.getTags().map((tag) => <span key={tag} className={styles.chip}>{tag}</span>)}
                                                </div>
                                            </>
                                        )}
                                        <CardActions
                                            itemLabel={`${morpheme.getKorean()} (${morpheme.getId()})`}
                                            onEdit={() => setEditorModal({ kind: "morpheme", mode: "edit", morpheme })}
                                            onDelete={() => setMorphemes((currentMorphemes) => currentMorphemes.filter((item) => item.getId() !== morpheme.getId()))}
                                        />
                                    </article>
                                ))}
                            </div>
                            {filteredMorphemes.length === 0 && <p className={styles.emptyText}>No matching morphemes.</p>}
                        </section>
                    )}

                    {configTab === "alterations" && (
                        <section className={styles.configPanel}>
                            <div className={styles.editorToolbar}>
                                <button type="button" className={styles.primaryButton} onClick={() => setEditorModal({ kind: "alteration", mode: "add", definition: null })}>
                                    Add Alteration Rule
                                </button>
                            </div>
                            <div className={styles.ruleList}>
                                {filteredAlterationDefinitions.map((definition) => (
                                    <article key={definition.id} className={styles.ruleCard}>
                                        <button type="button" className={styles.cardToggle} onClick={() => toggleCollapsed(`alteration:${definition.id}`)} aria-expanded={!isCollapsed(`alteration:${definition.id}`)}>
                                            <span>
                                                <strong>{definition.label} - {definition.korean}</strong>
                                                <small>{definition.kind}</small>
                                            </span>
                                            <span>{isCollapsed(`alteration:${definition.id}`) ? "Show" : "Hide"}</span>
                                        </button>
                                        {!isCollapsed(`alteration:${definition.id}`) && (
                                            <>
                                                <p className={styles.mutedLine}>{definition.id}</p>
                                                <div className={styles.ruleRows}>
                                                    {[...definition.rules].sort((a, b) => a.priority - b.priority).map((rule) => (
                                                        <div key={rule.id} className={styles.ruleRow}>
                                                            <strong>{rule.id}</strong>
                                                            <span>{rule.conditions.length} conditions</span>
                                                            <span>{rule.operations.length} operations</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                        <CardActions
                                            itemLabel={`alteration rule ${definition.id}`}
                                            onEdit={() => setEditorModal({ kind: "alteration", mode: "edit", definition })}
                                            onDelete={() => setAlterationDefinitions((currentDefinitions) => currentDefinitions.filter((item) => item.id !== definition.id))}
                                        />
                                    </article>
                                ))}
                            </div>
                            {filteredAlterationDefinitions.length === 0 && <p className={styles.emptyText}>No matching alteration rules.</p>}
                        </section>
                    )}

                    {configTab === "vocabularies" && (
                        <section className={styles.configPanel}>
                            <div className={styles.vocabularyPanel}>
                                <TemplateListBlock
                                    title="patternTemplates"
                                    templateIds={patternTemplates.map((template) => template.getId())}
                                    isCollapsed={isCollapsed("templates:patternTemplates")}
                                    onToggle={() => toggleCollapsed("templates:patternTemplates")}
                                    onDelete={deletePatternTemplate}
                                />
                                <TemplateListBlock
                                    title="constructionTemplates"
                                    templateIds={constructionTemplates.map((template) => template.getId())}
                                    isCollapsed={isCollapsed("templates:constructionTemplates")}
                                    onToggle={() => toggleCollapsed("templates:constructionTemplates")}
                                    onDelete={deleteConstructionTemplate}
                                />
                                <TemplateListBlock
                                    title="morphemeTemplates"
                                    templateIds={morphemeTemplates.map((template) => template.getId())}
                                    isCollapsed={isCollapsed("templates:morphemeTemplates")}
                                    onToggle={() => toggleCollapsed("templates:morphemeTemplates")}
                                    onDelete={deleteMorphemeTemplate}
                                />
                                <TemplateListBlock
                                    title="alterationTemplates"
                                    templateIds={alterationTemplates.map((template) => template.getId())}
                                    isCollapsed={isCollapsed("templates:alterationTemplates")}
                                    onToggle={() => toggleCollapsed("templates:alterationTemplates")}
                                    onDelete={deleteAlterationTemplate}
                                />
                                <VocabularyObjectBlock
                                    title="generationProfiles"
                                    count={filteredGenerationProfiles.length}
                                    isCollapsed={isCollapsed("vocabulary:generationProfiles")}
                                    onToggle={() => toggleCollapsed("vocabulary:generationProfiles")}
                                    onAdd={() => setEditorModal({ kind: "generationProfile", mode: "add", generationProfile: null })}
                                >
                                    {filteredGenerationProfiles.map((profile) => (
                                        <div key={profile.getId()} className={styles.valueItem}>
                                            <span className={styles.chip}>{profile.getId()}</span>
                                            <span className={styles.valueMeta}>
                                                {profile.getKind()}
                                                {describeVariantOptions(profile.getVariants())}
                                                {profile.getIsEnabled() ? " · enabled" : " · disabled"}
                                            </span>
                                            <div className={styles.valueActions}>
                                                <button type="button" className={styles.secondaryButton} onClick={() => setEditorModal({ kind: "generationProfile", mode: "edit", generationProfile: profile })}>Edit</button>
                                                <DangerButton
                                                    label="Delete"
                                                    title={`Delete profile "${profile.getId()}"?`}
                                                    message={<>Removes the generation profile. Practice sessions using it fall back to no profile.</>}
                                                    onConfirmed={() => setGenerationProfiles((currentProfiles) => currentProfiles.filter((item) => item.getId() !== profile.getId()))}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </VocabularyObjectBlock>
                                <VariantGroupsBlock
                                    variantGroups={variantGroups}
                                    search={normalizedConfigSearch}
                                    isCollapsed={isCollapsed("vocabulary:variantGroups")}
                                    onToggle={() => toggleCollapsed("vocabulary:variantGroups")}
                                    isGroupCollapsed={(group) => isCollapsed(`vocabulary:variantGroups:${group}`)}
                                    onToggleGroup={(group) => toggleCollapsed(`vocabulary:variantGroups:${group}`)}
                                    onAddGroup={addVariantGroup}
                                    onDeleteGroup={deleteVariantGroup}
                                    onAddValue={addVariantGroupValue}
                                    onRenameValue={renameVariantGroupValue}
                                    onDeleteValue={deleteVariantGroupValue}
                                />
                                <VocabularyBlock
                                    title="naturalnessTags"
                                    values={normalizedConfigSearch === "" ? naturalnessTags : naturalnessTags.filter((tag) => tag.toLowerCase().includes(normalizedConfigSearch))}
                                    isCollapsed={isCollapsed("vocabulary:naturalnessTags")}
                                    onToggle={() => toggleCollapsed("vocabulary:naturalnessTags")}
                                    onAddValue={(value) => setNaturalnessTags((currentTags) => uniqueSorted([...currentTags, value]))}
                                    onRenameValue={(originalValue, nextValue) => setNaturalnessTags((currentTags) => uniqueSorted(currentTags.map((value) =>
                                        value === originalValue ? nextValue : value
                                    )))}
                                    onDeleteValue={(valueToDelete) => setNaturalnessTags((currentTags) => currentTags.filter((value) => value !== valueToDelete))}
                                />
                                {visibleConfigLists.map(([listName, values]) => (
                                    <VocabularyBlock
                                        key={listName}
                                        title={listName}
                                        values={values}
                                        isCollapsed={isCollapsed(`vocabulary:${listName}`)}
                                        onToggle={() => toggleCollapsed(`vocabulary:${listName}`)}
                                        onAddValue={(value) => addConfigListValue(listName, value)}
                                        onRenameValue={(originalValue, nextValue) => renameConfigListValue(listName, originalValue, nextValue)}
                                        onDeleteValue={(value) => deleteConfigListValue(listName, value)}
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {configTab === "transfer" && (
                        <EngineTransferPanel payload={enginePayload} onImport={applyImportedConfig} />
                    )}
                </section>
            )}

            {editorModal?.kind === "pattern" && (
                <PatternEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    morphemes={morphemes}
                    alterationDefinitions={alterationDefinitions}
                    patternTemplates={patternTemplates}
                    constructionTemplates={constructionTemplates}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertPattern}
                    onSaveTemplate={upsertPatternTemplate}
                />
            )}

            {editorModal?.kind === "morpheme" && (
                <MorphemeEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    naturalnessTags={naturalnessTags}
                    morphemeTemplates={morphemeTemplates}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertMorpheme}
                    onSaveTemplate={upsertMorphemeTemplate}
                />
            )}

            {editorModal?.kind === "alteration" && (
                <AlterationEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    alterationTemplates={alterationTemplates}
                    variantGroups={variantGroups}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertAlterationDefinition}
                    onSaveTemplate={upsertAlterationTemplate}
                />
            )}

            {editorModal?.kind === "generationProfile" && (
                <GenerationProfileEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    naturalnessTags={naturalnessTags}
                    variantGroups={variantGroups}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertGenerationProfile}
                />
            )}

            {inspectedOutput !== null && (
                <OutputDetailModal
                    output={inspectedOutput}
                    onClose={() => setInspectedOutputId(null)}
                />
            )}

            <Modal
                isOpen={outputsJson !== null}
                onClose={() => setOutputsJson(null)}
                title={`Recent Outputs JSON — ${outputs.length} output${outputs.length === 1 ? "" : "s"}`}
                footer={
                    <>
                        <button type="button" className={styles.secondaryButton} onClick={() => setOutputsJson(null)}>
                            Close
                        </button>
                        <button type="button" className={styles.primaryButton} onClick={copyOutputsJson}>
                            {hasCopiedOutputsJson ? "Copied" : "Copy to clipboard"}
                        </button>
                    </>
                }
            >
                <textarea
                    className={styles.jsonPreview}
                    readOnly
                    value={outputsJson ?? ""}
                    onFocus={(event) => event.target.select()}
                    spellCheck={false}
                />
            </Modal>

        </main>
    );
}

/* What the sentence has to teach, beside the words that earned it. Renders nothing at all when
no slot in this generation carries a note, which is the common case — an empty heading under
every sentence would train the reader to stop looking. */
function OutputLearnerNotes({ slotDetails }: { slotDetails: EngineOutputSlotDetail[] }) {
    const noteRows = slotDetails.flatMap((detail) =>
        detail.learnerNotes.map((note, index) => ({
            key: `${detail.slotId}-${index}`,
            value: describeSlotNoteValue(detail),
            note,
        }))
    );

    if (noteRows.length === 0) {
        return null;
    }

    return (
        <div className={styles.outputNotes}>
            {noteRows.map((row) => (
                <p key={row.key} className={styles.outputNoteRow}>
                    <span className={styles.outputNoteValue}>{row.value}</span>
                    <span className={styles.outputNoteText}>{row.note}</span>
                </p>
            ))}
        </div>
    );
}

/* The note is written about a dictionary word, but the sentence shows an altered one, so 있다's
note appears beside 있어요. Leading with the surface form is what lets the reader find it by eye;
the dictionary form follows in brackets when alteration changed it, which is also the only place
the two are shown together. */
function describeSlotNoteValue(detail: EngineOutputSlotDetail): string {
    const surfaceKorean = detail.korean.trim();
    const dictionaryKorean = detail.baseKorean?.trim() ?? "";

    if (surfaceKorean === "") {
        return dictionaryKorean === "" ? detail.slotId : dictionaryKorean;
    }

    if (dictionaryKorean === "" || dictionaryKorean === surfaceKorean) {
        return surfaceKorean;
    }

    return `${surfaceKorean} (${dictionaryKorean})`;
}

function Metric({ label, value }: { label: string; value: number }) {
    return (
        <div className={styles.metric}>
            <strong>{value}</strong>
            <span>{label}</span>
        </div>
    );
}

/* One generation, opened up. The sentence is the visible half of the roll; this is the other
half — which pattern produced it, what each slot was filled with, and what the empty spaces in it
used to be. */
function OutputDetailModal({ output, onClose }: { output: EngineOutputView; onClose: () => void }) {
    const rolledVariants = Object.entries(output.activeVariants);

    return (
        <Modal
            isOpen
            onClose={onClose}
            title="Output Detail"
            footer={
                <button type="button" className={styles.secondaryButton} onClick={onClose}>
                    Close
                </button>
            }
        >
            <div className={styles.outputDetail}>
                <div className={styles.outputMeta}>
                    <span>
                        {output.patternId}
                        {output.constructionType === "" ? "" : ` · ${output.constructionType}`}
                    </span>
                    <span className={output.isComplete ? styles.completeBadge : styles.incompleteBadge}>
                        {output.isComplete ? "Complete" : "Incomplete"}
                    </span>
                </div>

                <p className={styles.detailKorean}>{output.korean}</p>
                <p className={styles.detailEnglish}>{output.english}</p>

                <div className={styles.detailBlock}>
                    <h3 className={styles.detailHeading}>Variants rolled</h3>
                    {rolledVariants.length === 0 ? (
                        <p className={styles.emptyText}>
                            None — no profile was active, so the pattern decided everything.
                        </p>
                    ) : (
                        <div className={styles.resolvedGrid}>
                            {rolledVariants.map(([group, value]) => (
                                <span key={group}>{group}: {value}</span>
                            ))}
                        </div>
                    )}
                </div>

                <div className={styles.detailBlock}>
                    <h3 className={styles.detailHeading}>Slots</h3>
                    {output.slotDetails.length === 0 ? (
                        <p className={styles.emptyText}>This pattern declares no slots.</p>
                    ) : (
                        <div className={styles.slotDetailList}>
                            {output.slotDetails.map((detail) => (
                                <div
                                    key={detail.slotId}
                                    className={detail.isIncluded ? styles.slotDetailRow : styles.slotDetailRowExcluded}
                                >
                                    <div className={styles.slotDetailHeader}>
                                        <strong>{detail.slotId}</strong>
                                        <small>
                                            {[
                                                detail.role,
                                                detail.category,
                                                detail.kind,
                                                detail.isRequired ? "required" : "optional",
                                            ].filter((part) => part !== "").join(" · ")}
                                        </small>
                                    </div>

                                    {detail.isIncluded ? (
                                        <div className={styles.slotDetailValues}>
                                            <span className={styles.slotDetailKorean}>
                                                {detail.korean === "" ? "(no text)" : detail.korean}
                                            </span>
                                            <span className={styles.slotDetailEnglish}>
                                                {detail.english === "" ? "(no text)" : detail.english}
                                            </span>
                                            <small className={styles.mutedLine}>{describeSlotSource(detail)}</small>
                                            {detail.learnerNotes.map((note, index) => (
                                                <small key={index} className={styles.slotDetailNote}>{note}</small>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className={styles.slotDetailExclusion}>
                                            {detail.exclusionReason === null
                                                ? "Left out"
                                                : exclusionReasonLabels[detail.exclusionReason]}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}

/* Where an included slot's text came from. A literal wrote its own; a morpheme slot names the
word it drew, and shows the dictionary form beside the final one whenever an alteration rewrote
it, which is the only place that rewrite is visible. */
function describeSlotSource(detail: EngineOutputSlotDetail): string {
    if (detail.morphemeId === null) {
        return "literal text from the pattern";
    }

    if (detail.baseKorean !== null && detail.baseKorean !== detail.korean) {
        return `${detail.morphemeId} · ${detail.baseKorean} → ${detail.korean}`;
    }

    return detail.morphemeId;
}

/* From this share of Firestore's document limit, the size line turns into a warning, early
enough to act before saves start being refused. */
const STORAGE_WARNING_SHARE = 0.8;

/* Patterns are stored one per document, so the main document and the largest pattern are the
two that can approach the limit. */
function StorageUsage({ report }: { report: EngineConfigStorageReport }) {
    const largest = getLargestStoredDocument(report);
    const isWarning = largest.bytes / report.limitBytes >= STORAGE_WARNING_SHARE;
    const percentOfLimit = (bytes: number) => `${Math.round((bytes / report.limitBytes) * 100)}%`;

    return (
        <p className={isWarning ? styles.storageWarning : styles.persistenceStatus}>
            Stored size: config {formatStorageBytes(report.mainDocumentBytes)} ({percentOfLimit(report.mainDocumentBytes)})
            {report.largestPattern
                ? `, largest pattern ${formatStorageBytes(report.largestPattern.bytes)} (${percentOfLimit(report.largestPattern.bytes)})`
                : ""}
            {` of the ${formatStorageBytes(report.limitBytes)} per-document limit`}
            {isWarning ? ` - ${largest.label} is nearing it; saves above it will be refused.` : ""}
        </p>
    );
}

function getPersistenceLabel(status: PersistenceStatus) {
    switch (status) {
        case "loading":
            return "Loading";
        case "ready":
            return "Ready";
        case "saving":
            return "Saving";
        case "saved":
            return "Saved";
        case "error":
            return "Error";
    }
}

/* Confirmation lives here rather than at each call site so that every card in the config views
is covered by construction: a new list cannot forget to ask. */
function CardActions({ onEdit, onDelete, itemLabel }: { onEdit: () => void; onDelete: () => void; itemLabel: string }) {
    const confirm = useConfirm();

    async function requestDelete() {
        const confirmed = await confirm({
            title: `Delete ${itemLabel}?`,
            message: <>This removes <code>{itemLabel}</code> from the config. It cannot be undone.</>,
        });

        if (!confirmed) return;

        onDelete();
    }

    return (
        <div className={styles.cardActions}>
            <button type="button" className={styles.secondaryButton} onClick={onEdit}>Edit</button>
            <button type="button" className={styles.dangerButton} onClick={() => void requestDelete()}>Delete</button>
        </div>
    );
}

/* Every destructive control on this page routes through here, so the guarantee is structural
rather than a rule someone has to remember: there is no plain onClick delete left to copy. */
function DangerButton({
    label,
    title,
    message,
    confirmLabel,
    onConfirmed,
}: {
    label: string;
    title: string;
    message: ReactNode;
    confirmLabel?: string;
    onConfirmed: () => void;
}) {
    const confirm = useConfirm();

    async function requestDelete() {
        const confirmed = await confirm({ title, message, confirmLabel });

        if (!confirmed) return;

        onConfirmed();
    }

    return (
        <button type="button" className={styles.dangerButton} onClick={() => void requestDelete()}>
            {label}
        </button>
    );
}

/* The axes a generation rolls, each with the values it admits. A group is a list like any other
vocabulary entry, so each one reuses VocabularyBlock; what this adds is creating and removing the
groups themselves, which is the part that used to require a code change. */
function VariantGroupsBlock({
    variantGroups,
    search,
    isCollapsed,
    onToggle,
    isGroupCollapsed,
    onToggleGroup,
    onAddGroup,
    onDeleteGroup,
    onAddValue,
    onRenameValue,
    onDeleteValue,
}: {
    variantGroups: EngineVariantOptions;
    search: string;
    isCollapsed: boolean;
    onToggle: () => void;
    isGroupCollapsed: (group: string) => boolean;
    onToggleGroup: (group: string) => void;
    onAddGroup: (group: string) => void;
    onDeleteGroup: (group: string) => void;
    onAddValue: (group: string, value: string) => void;
    onRenameValue: (group: string, originalValue: string, nextValue: string) => void;
    onDeleteValue: (group: string, value: string) => void;
}) {
    const [newGroup, setNewGroup] = useState("");
    const groups = Object.keys(variantGroups);

    function handleAddGroup(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedGroup = newGroup.trim();
        if (trimmedGroup === "") return;

        onAddGroup(trimmedGroup);
        setNewGroup("");
    }

    return (
        <section className={styles.vocabularyBlock}>
            <button type="button" className={styles.cardToggle} onClick={onToggle} aria-expanded={!isCollapsed}>
                <span>
                    <strong>variantGroups</strong>
                    <small>{groups.length} axes</small>
                </span>
                <span>{isCollapsed ? "Show" : "Hide"}</span>
            </button>
            {!isCollapsed && (
                <>
                    <form className={styles.inlineValueForm} onSubmit={handleAddGroup}>
                        <input value={newGroup} onChange={(event) => setNewGroup(event.target.value)} placeholder="Add axis..." />
                        <button type="submit" className={styles.secondaryButton}>Add Axis</button>
                    </form>
                    <p className={styles.slotLockHint}>
                        One value is rolled per axis per sentence. speechLevel is special only in that
                        its values are read as morpheme formalities when vocabulary is filtered, so
                        they must stay within casual, neutral, polite, formal, honorific and slang.
                        Every other axis is free-form. Deleting an axis here leaves the definitions
                        and profiles that already claim it untouched.
                    </p>
                    {groups.map((group) => (
                        <div key={group} className={styles.valueItem}>
                            <VocabularyBlock
                                title={group}
                                values={search === ""
                                    ? variantGroups[group]
                                    : variantGroups[group].filter((value) => value.toLowerCase().includes(search))}
                                isCollapsed={isGroupCollapsed(group)}
                                onToggle={() => onToggleGroup(group)}
                                onAddValue={(value) => onAddValue(group, value)}
                                onRenameValue={(originalValue, nextValue) => onRenameValue(group, originalValue, nextValue)}
                                onDeleteValue={(value) => onDeleteValue(group, value)}
                            />
                            <div className={styles.valueActions}>
                                <DangerButton
                                    label="Delete Axis"
                                    title={`Delete the ${group} axis?`}
                                    message={<>Removes the axis and its {variantGroups[group].length} value(s). Definitions and profiles that already claim <code>{group}</code> are left untouched.</>}
                                    onConfirmed={() => onDeleteGroup(group)}
                                />
                            </div>
                        </div>
                    ))}
                </>
            )}
        </section>
    );
}

function VocabularyBlock({
    title,
    values,
    isCollapsed,
    onToggle,
    onAddValue,
    onRenameValue,
    onDeleteValue,
}: {
    title: string;
    values: string[];
    isCollapsed: boolean;
    onToggle: () => void;
    onAddValue: (value: string) => void;
    onRenameValue: (originalValue: string, nextValue: string) => void;
    onDeleteValue: (value: string) => void;
}) {
    const [newValue, setNewValue] = useState("");
    const [editingValue, setEditingValue] = useState<string | null>(null);
    const [editValue, setEditValue] = useState("");

    function handleAddValue(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedValue = newValue.trim();
        if (trimmedValue === "") return;

        onAddValue(trimmedValue);
        setNewValue("");
    }

    function startEditing(value: string) {
        setEditingValue(value);
        setEditValue(value);
    }

    function submitEdit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmedValue = editValue.trim();

        if (editingValue === null || trimmedValue === "") return;

        onRenameValue(editingValue, trimmedValue);
        setEditingValue(null);
        setEditValue("");
    }

    return (
        <section className={styles.vocabularyBlock}>
            <button type="button" className={styles.cardToggle} onClick={onToggle} aria-expanded={!isCollapsed}>
                <span>
                    <strong>{title}</strong>
                    <small>{values.length} items</small>
                </span>
                <span>{isCollapsed ? "Show" : "Hide"}</span>
            </button>
            {!isCollapsed && (
                <>
                    <form className={styles.inlineValueForm} onSubmit={handleAddValue}>
                        <input value={newValue} onChange={(event) => setNewValue(event.target.value)} placeholder={`Add ${title} item...`} />
                        <button type="submit" className={styles.secondaryButton}>Add Item</button>
                    </form>
                    <div className={styles.valueList}>
                        {values.map((value) => (
                            <div key={value} className={styles.valueItem}>
                                {editingValue === value ? (
                                    <form className={styles.inlineEditForm} onSubmit={submitEdit}>
                                        <input value={editValue} onChange={(event) => setEditValue(event.target.value)} autoFocus />
                                        <button type="submit" className={styles.secondaryButton}>Save</button>
                                        <button type="button" className={styles.dangerButton} onClick={() => setEditingValue(null)}>Cancel</button>
                                    </form>
                                ) : (
                                    <>
                                        <span className={styles.chip}>{value}</span>
                                        <div className={styles.valueActions}>
                                            <button type="button" className={styles.secondaryButton} onClick={() => startEditing(value)}>Edit</button>
                                            <DangerButton
                                                label="Delete"
                                                title={`Delete "${value}"?`}
                                                message={<>Removes <code>{value}</code> from <code>{title}</code>. Records already using it keep the value; it just stops being offered.</>}
                                                onConfirmed={() => onDeleteValue(value)}
                                            />
                                        </div>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}

/* Templates only ever needed listing and removal: they are created from the editor modals and
changed by loading one, editing, and saving over the same id. What was missing was any way to
see what exists and any way to get rid of it. */
function TemplateListBlock({
    title,
    templateIds,
    isCollapsed,
    onToggle,
    onDelete,
}: {
    title: string;
    templateIds: string[];
    isCollapsed: boolean;
    onToggle: () => void;
    onDelete: (templateId: string) => void;
}) {
    return (
        <section className={styles.vocabularyBlock}>
            <button type="button" className={styles.cardToggle} onClick={onToggle} aria-expanded={!isCollapsed}>
                <span>
                    <strong>{title}</strong>
                    <small>{templateIds.length} items</small>
                </span>
                <span>{isCollapsed ? "Show" : "Hide"}</span>
            </button>
            {isCollapsed ? null : (
                <div className={styles.valueList}>
                    {templateIds.length === 0 ? (
                        <p className={styles.emptyText}>None saved yet.</p>
                    ) : (
                        templateIds.map((templateId) => (
                            <div key={templateId} className={styles.valueItem}>
                                <span className={styles.chip}>{templateId}</span>
                                <div className={styles.valueActions}>
                                    <DangerButton
                                        label="Delete"
                                        title={`Delete template "${templateId}"?`}
                                        message={<>Removes the saved <code>{title}</code> entry. Anything already created from it is unaffected.</>}
                                        onConfirmed={() => onDelete(templateId)}
                                    />
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </section>
    );
}

function VocabularyObjectBlock({
    title,
    count,
    isCollapsed,
    onToggle,
    onAdd,
    children,
}: {
    title: string;
    count: number;
    isCollapsed: boolean;
    onToggle: () => void;
    onAdd: () => void;
    children: ReactNode;
}) {
    return (
        <section className={styles.vocabularyBlock}>
            <button type="button" className={styles.cardToggle} onClick={onToggle} aria-expanded={!isCollapsed}>
                <span>
                    <strong>{title}</strong>
                    <small>{count} items</small>
                </span>
                <span>{isCollapsed ? "Show" : "Hide"}</span>
            </button>
            {!isCollapsed && (
                <>
                    <div className={styles.inlineValueForm}>
                        <button type="button" className={styles.secondaryButton} onClick={onAdd}>Add Item</button>
                    </div>
                    <div className={styles.valueList}>
                        {children}
                    </div>
                </>
            )}
        </section>
    );
}

/* Both templates are read together, since a slot may appear on only one side — a literal
carrying English glue never shows up in the Korean. */
function getTemplatePlaceholderIds(form: {
    koreanTemplate: string;
    englishTemplate: string;
    englishTemplatesByVariant?: Record<string, string>;
}): string[] {
    /* The per-tense English counts too. Reading only the two main templates reported slots as
    unreferenced while they were being used by the past-tense line right below. */
    const allTemplates = [
        form.koreanTemplate,
        form.englishTemplate,
        ...Object.values(form.englishTemplatesByVariant ?? {}),
    ].join(" ");

    const placeholderIds = [...allTemplates.matchAll(/\{([^}]+)\}/g)]
        .map((match) => match[1].trim())
        .filter((placeholderId) => placeholderId !== "");

    return uniqueSorted(placeholderIds);
}

function getMissingSlotIds(form: PatternFormState): string[] {
    const declaredSlotIds = form.slots.map((slot) => slot.id.trim());

    return getTemplatePlaceholderIds(form).filter((placeholderId) =>
        !declaredSlotIds.includes(placeholderId)
    );
}

/* The other direction, which is how a mistyped placeholder becomes visible: a slot nobody
references contributes nothing, and so does {countedNounn}. Both used to render as an empty
string indistinguishable from a slot that was deliberately dropped. */
function getUnreferencedSlotIds(form: PatternFormState): string[] {
    const placeholderIds = getTemplatePlaceholderIds(form);

    return form.slots
        .map((slot) => slot.id.trim())
        .filter((slotId) => slotId !== "" && !placeholderIds.includes(slotId));
}

type SlotOrderProblem = {
    slotId: string;
    field: string;
    referencedSlotId: string;
    reason: "later" | "missing";
};

/* Every slot dependency has to point upward, because the fold hands a slot only what the slots
above it resolved to. A reference pointing down reads nothing, fails closed, and takes its slot
out of every sentence — with no error anywhere, which is the same silent emptiness a mistyped
placeholder used to cause.

Reordering is what makes this worth checking: the three dropdowns only ever offer legal targets,
so before slots could move, a bad reference was unreachable. Linked Slot is included even though
its dropdown was always unrestricted — it reads resolvedSlotMorphemeIds, so it has the same
upward-only requirement and has been able to point down all along. */
function getSlotOrderProblems(slots: SlotFormState[]): SlotOrderProblem[] {
    const positionBySlotId = new Map<string, number>();

    slots.forEach((slot, index) => {
        const slotId = slot.id.trim();

        if (slotId !== "" && !positionBySlotId.has(slotId)) {
            positionBySlotId.set(slotId, index);
        }
    });

    return slots.flatMap((slot, index) => {
        const slotId = slot.id.trim() || `Slot ${index + 1}`;

        return [
            { field: "Requires Slot", referencedSlotId: slot.requiresSlotId.trim() },
            { field: "Excluded By Slot", referencedSlotId: slot.excludedBySlotId.trim() },
            { field: "Different From Slot", referencedSlotId: slot.differentFromSlotId.trim() },
            { field: "Linked Slot", referencedSlotId: slot.linkedSlotId.trim() },
        ]
            .filter((reference) => reference.referencedSlotId !== "")
            .flatMap((reference): SlotOrderProblem[] => {
                const referencedPosition = positionBySlotId.get(reference.referencedSlotId);

                if (referencedPosition === undefined) {
                    return [{ slotId, ...reference, reason: "missing" }];
                }

                if (referencedPosition >= index) {
                    return [{ slotId, ...reference, reason: "later" }];
                }

                return [];
            });
    });
}

function SlotOrderWarnings({ slots }: { slots: SlotFormState[] }) {
    const problems = getSlotOrderProblems(slots);

    if (problems.length === 0) {
        return null;
    }

    return (
        <div className={styles.templateReconciliation}>
            <div className={styles.templateReconciliationRow}>
                <span>
                    {problems.length === 1
                        ? "1 dependency cannot be read:"
                        : `${problems.length} dependencies cannot be read:`}
                </span>
                {problems.map((problem) => (
                    <span key={`${problem.slotId}-${problem.field}`} className={styles.chip}>
                        {problem.slotId} · {problem.field} → {problem.referencedSlotId}
                        {problem.reason === "missing" ? " (no such slot)" : " (below it)"}
                    </span>
                ))}
                <span className={styles.templateReconciliationHint}>
                    These slots will never appear. Move them below what they depend on, or repoint
                    the field.
                </span>
            </div>
        </div>
    );
}

function TemplateReconciliation({
    form,
    onAddMissingSlots,
}: {
    form: PatternFormState;
    onAddMissingSlots: () => void;
}) {
    const missingSlotIds = getMissingSlotIds(form);
    const unreferencedSlotIds = getUnreferencedSlotIds(form);

    if (missingSlotIds.length === 0 && unreferencedSlotIds.length === 0) {
        return null;
    }

    return (
        <div className={styles.templateReconciliation}>
            {missingSlotIds.length > 0 ? (
                <div className={styles.templateReconciliationRow}>
                    <span>
                        {missingSlotIds.length === 1
                            ? "1 placeholder has no slot:"
                            : `${missingSlotIds.length} placeholders have no slot:`}
                    </span>
                    {missingSlotIds.map((slotId) => (
                        <span key={slotId} className={styles.chip}>{slotId}</span>
                    ))}
                    <button type="button" className={styles.secondaryButton} onClick={onAddMissingSlots}>
                        {missingSlotIds.length === 1 ? "Add it" : "Add them"}
                    </button>
                </div>
            ) : null}
            {unreferencedSlotIds.length > 0 ? (
                <div className={styles.templateReconciliationRow}>
                    <span>
                        {unreferencedSlotIds.length === 1
                            ? "1 slot is in no template:"
                            : `${unreferencedSlotIds.length} slots are in no template:`}
                    </span>
                    {unreferencedSlotIds.map((slotId) => (
                        <span key={slotId} className={styles.chip}>{slotId}</span>
                    ))}
                    <span className={styles.templateReconciliationHint}>
                        Check for a typo — these contribute nothing.
                    </span>
                </div>
            ) : null}
        </div>
    );
}

function TemplateWithSlotChips({ template, className }: { template: string; className: string }) {
    const parts = template.split(/(\{[^}]+\})/g).filter((part) => part.length > 0);

    return (
        <p className={`${className} ${styles.templateChipLine}`}>
            {parts.map((part, index) => {
                const isSlot = part.startsWith("{") && part.endsWith("}");
                const label = isSlot ? part.slice(1, -1) : part;

                return isSlot ? (
                    <span key={`${part}-${index}`} className={styles.templateSlotChip}>{label}</span>
                ) : (
                    <span key={`${part}-${index}`}>{part}</span>
                );
            })}
        </p>
    );
}

function Field({
    label,
    name,
    value,
    onChange,
    required = false,
}: {
    label: string;
    name: string;
    value: string;
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    required?: boolean;
}) {
    return (
        <label className={styles.formField}>
            {label}
            <input name={name} value={value} onChange={onChange} required={required} />
        </label>
    );
}

function SelectField({
    label,
    name,
    value,
    options,
    onChange,
    required = false,
    allowEmpty = false,
    placeholder = "Select...",
}: {
    label: string;
    name: string;
    value: string;
    options: string[];
    onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
    required?: boolean;
    allowEmpty?: boolean;
    placeholder?: string;
}) {
    return (
        <label className={styles.formField}>
            {label}
            <select name={name} value={value} onChange={onChange} required={required}>
                {allowEmpty && <option value="">None</option>}
                {/* Without an option matching an empty value, the browser auto-selects the
                    first option while form state stays "", silently saving a blank value. */}
                {!allowEmpty && <option value="" disabled>{placeholder}</option>}
                {options.map((option) => (
                    <option key={option} value={option}>{option}</option>
                ))}
            </select>
        </label>
    );
}

function TagPicker({
    label,
    selectedTags,
    availableTags,
    onChange,
}: {
    label: string;
    selectedTags: string[];
    availableTags: string[];
    onChange: (tags: string[]) => void;
}) {
    const [query, setQuery] = useState("");
    const normalizedQuery = query.trim().toLowerCase();
    const filteredTags = uniqueSorted(availableTags)
        .filter((tag) => !selectedTags.includes(tag))
        .filter((tag) => normalizedQuery === "" || tag.toLowerCase().includes(normalizedQuery))
        .slice(0, 18);
    const canAddTypedTag = query.trim().length > 0 && !selectedTags.includes(query.trim());

    function addTag(tag: string) {
        onChange(uniqueSorted([...selectedTags, tag]));
        setQuery("");
    }

    function removeTag(tag: string) {
        onChange(selectedTags.filter((item) => item !== tag));
    }

    return (
        <div className={styles.tagPicker}>
            <span className={styles.tagPickerLabel}>{label}</span>
            {selectedTags.length > 0 && (
                <div className={styles.chipRow}>
                    {selectedTags.map((tag) => (
                        <button key={tag} type="button" className={styles.selectedChip} onClick={() => removeTag(tag)}>
                            {tag}
                        </button>
                    ))}
                </div>
            )}
            <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tags..."
            />
            <div className={styles.pickChipRow}>
                {filteredTags.map((tag) => (
                    <button key={tag} type="button" className={styles.pickChip} onClick={() => addTag(tag)}>
                        {tag}
                    </button>
                ))}
                {canAddTypedTag && (
                    <button type="button" className={styles.pickChip} onClick={() => addTag(query.trim())}>
                        Add "{query.trim()}"
                    </button>
                )}
            </div>
        </div>
    );
}

function GenerationProfileEditorModal({
    modal,
    configLists,
    naturalnessTags,
    variantGroups,
    onClose,
    onSubmit,
}: {
    modal: Extract<EditorModal, { kind: "generationProfile" }>;
    configLists: ConfigListMap;
    naturalnessTags: string[];
    variantGroups: EngineVariantOptions;
    onClose: () => void;
    onSubmit: (generationProfile: EngineGenerationProfile, originalId?: string) => void;
}) {
    const profile = modal.generationProfile;
    const originalId = profile?.getId();
    const [form, setForm] = useState<GenerationProfileFormState>(() => ({
        id: profile?.getId() ?? "",
        kind: profile?.getKind() ?? "custom",
        /* Taken whole. getVariants() has already folded the legacy registers and
        preferredFormalities fields into the speechLevel group. */
        variants: { ...(profile?.getVariants() ?? {}) },
        blockedFormalities: profile?.getBlockedFormalities() ?? [],
        preferredNaturalnessTags: profile?.getPreferredNaturalnessTags() ?? [],
        blockedNaturalnessTags: profile?.getBlockedNaturalnessTags() ?? [],
        preferredTags: profile?.getPreferredTags() ?? [],
        blockedTags: profile?.getBlockedTags() ?? [],
        preferredCategories: profile?.getPreferredCategories() ?? [],
        blockedCategories: profile?.getBlockedCategories() ?? [],
        preferredPatternTags: profile?.getPreferredPatternTags() ?? [],
        blockedPatternTags: profile?.getBlockedPatternTags() ?? [],
        preferredConstructionTypes: profile?.getPreferredConstructionTypes() ?? [],
        blockedConstructionTypes: profile?.getBlockedConstructionTypes() ?? [],
        weightBoost: String(profile?.getWeightBoost() ?? 1),
        isEnabled: profile?.getIsEnabled() ?? true,
        notes: profile?.getNotes() ?? "",
    }));

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit(
            new EngineGenerationProfile({
                id: form.id.trim(),
                kind: form.kind,
                variants: pruneProfileVariants(form.variants),
                blockedFormalities: form.blockedFormalities,
                preferredNaturalnessTags: form.preferredNaturalnessTags,
                blockedNaturalnessTags: form.blockedNaturalnessTags,
                preferredTags: form.preferredTags,
                blockedTags: form.blockedTags,
                preferredCategories: form.preferredCategories,
                blockedCategories: form.blockedCategories,
                preferredPatternTags: form.preferredPatternTags,
                blockedPatternTags: form.blockedPatternTags,
                preferredConstructionTypes: form.preferredConstructionTypes,
                blockedConstructionTypes: form.blockedConstructionTypes,
                weightBoost: Number(form.weightBoost) || 1,
                isEnabled: form.isEnabled,
                notes: form.notes.trim(),
            }),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Generation Profile" : "Edit Generation Profile"} footer={<ModalFooter formId="engine-generation-profile-form" onClose={onClose} />}>
            <form id="engine-generation-profile-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <SelectField label="Kind" name="kind" value={form.kind} options={generationProfileKinds} onChange={handleChange} required />
                </div>
                <div className={styles.twoColumnForm}>
                    {getEditableVariantGroups(variantGroups, Object.keys(form.variants)).map((group) => (
                        <TagPicker
                            key={group}
                            label={group}
                            selectedTags={form.variants[group] ?? []}
                            availableTags={variantGroups[group] ?? form.variants[group] ?? []}
                            onChange={(values) => setForm((currentForm) => ({
                                ...currentForm,
                                variants: { ...currentForm.variants, [group]: values },
                            }))}
                        />
                    ))}
                </div>
                <p className={styles.slotLockHint}>
                    One value is picked from each axis per sentence, and that single decision drives
                    which morphemes are admitted, which ending the verb takes, and which English
                    template is rendered — so the pronoun and the ending always agree. Holding one
                    axis fixed and varying the other turns a pattern into a focused drill. Leave an
                    axis empty to let the pattern decide it. Axes are edited under variantGroups in
                    the vocabulary tab.
                </p>
                <div className={styles.twoColumnForm}>
                    <label className={styles.formField}>
                        Weight Boost
                        <input name="weightBoost" type="number" min="0" step="0.05" value={form.weightBoost} onChange={handleChange} />
                    </label>
                    <TagPicker label="Blocked Formalities" selectedTags={form.blockedFormalities} availableTags={formalityOptions} onChange={(blockedFormalities) => setForm((currentForm) => ({ ...currentForm, blockedFormalities: blockedFormalities as EngineMorphemeFormality[] }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Preferred Naturalness" selectedTags={form.preferredNaturalnessTags} availableTags={naturalnessTags} onChange={(preferredNaturalnessTags) => setForm((currentForm) => ({ ...currentForm, preferredNaturalnessTags }))} />
                    <TagPicker label="Blocked Naturalness" selectedTags={form.blockedNaturalnessTags} availableTags={naturalnessTags} onChange={(blockedNaturalnessTags) => setForm((currentForm) => ({ ...currentForm, blockedNaturalnessTags }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Preferred Morpheme Tags" selectedTags={form.preferredTags} availableTags={configLists.tags ?? []} onChange={(preferredTags) => setForm((currentForm) => ({ ...currentForm, preferredTags }))} />
                    <TagPicker label="Blocked Morpheme Tags" selectedTags={form.blockedTags} availableTags={configLists.tags ?? []} onChange={(blockedTags) => setForm((currentForm) => ({ ...currentForm, blockedTags }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Preferred Categories" selectedTags={form.preferredCategories} availableTags={configLists.morphemeCategories ?? []} onChange={(preferredCategories) => setForm((currentForm) => ({ ...currentForm, preferredCategories }))} />
                    <TagPicker label="Blocked Categories" selectedTags={form.blockedCategories} availableTags={configLists.morphemeCategories ?? []} onChange={(blockedCategories) => setForm((currentForm) => ({ ...currentForm, blockedCategories }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Preferred Pattern Tags" selectedTags={form.preferredPatternTags} availableTags={configLists.tags ?? []} onChange={(preferredPatternTags) => setForm((currentForm) => ({ ...currentForm, preferredPatternTags }))} />
                    <TagPicker label="Blocked Pattern Tags" selectedTags={form.blockedPatternTags} availableTags={configLists.tags ?? []} onChange={(blockedPatternTags) => setForm((currentForm) => ({ ...currentForm, blockedPatternTags }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Preferred Construction Types" selectedTags={form.preferredConstructionTypes} availableTags={configLists.constructionTypes ?? []} onChange={(preferredConstructionTypes) => setForm((currentForm) => ({ ...currentForm, preferredConstructionTypes }))} />
                    <TagPicker label="Blocked Construction Types" selectedTags={form.blockedConstructionTypes} availableTags={configLists.constructionTypes ?? []} onChange={(blockedConstructionTypes) => setForm((currentForm) => ({ ...currentForm, blockedConstructionTypes }))} />
                </div>
                <label className={styles.formField}>
                    Notes
                    <textarea name="notes" value={form.notes} onChange={handleChange} rows={3} />
                </label>
                <label className={styles.checkboxLabel}>
                    <input type="checkbox" name="isEnabled" checked={form.isEnabled} onChange={handleChange} />
                    <span>Enabled</span>
                </label>
            </form>
        </Modal>
    );
}


function PatternEditorModal({
    modal,
    configLists,
    morphemes,
    alterationDefinitions,
    patternTemplates,
    constructionTemplates,
    onClose,
    onSubmit,
    onSaveTemplate,
}: {
    modal: Extract<EditorModal, { kind: "pattern" }>;
    configLists: ConfigListMap;
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    patternTemplates: EnginePatternTemplate[];
    constructionTemplates: EngineConstructionTemplate[];
    onClose: () => void;
    onSubmit: (pattern: EnginePattern, originalId?: string) => void;
    onSaveTemplate: (payload: PatternTemplateSavePayload) => void;
}) {
    const originalId = modal.pattern?.getId();
    const [selectedConstructionTemplateId, setSelectedConstructionTemplateId] = useState("");
    const [templateSaveId, setTemplateSaveId] = useState(() =>
        modal.pattern?.getId() ? `${modal.pattern.getId()}Template` : ""
    );
    const willOverwriteTemplate = patternTemplates.some((template) =>
        template.getId() === templateSaveId.trim()
    );
    const [form, setForm] = useState<PatternFormState>(() => ({
        id: modal.pattern?.getId() ?? "",
        constructionType: modal.pattern?.getConstructionType() ?? "",
        koreanTemplate: modal.pattern?.getKoreanTemplate() ?? "",
        englishTemplate: modal.pattern?.getEnglishTemplate() ?? "",
        englishTemplatesByVariant: modal.pattern?.getEnglishTemplatesByVariant() ?? {},
        tags: modal.pattern?.getTags() ?? [],
        notes: modal.pattern?.getNotes() ?? "",
        slots: modal.pattern ? modal.pattern.getSlots().map(slotToForm) : [createSlotForm(0)],
        isEnabled: modal.pattern?.getIsEnabled() ?? true,
    }));
    const availableTags = configLists.tags ?? [];
    const constructionTypeOptions = configValues(configLists, "constructionTypes", form.constructionType);
    const templateOptions = constructionTemplates.filter((template) => template.getIsEnabled());

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
    }

    function updateSlot(formId: string, updates: Partial<SlotFormState>) {
        setForm((currentForm) => ({
            ...currentForm,
            slots: currentForm.slots.map((slot) =>
                slot.formId === formId ? { ...slot, ...updates } : slot
            ),
        }));
    }

    function addSlot() {
        setForm((currentForm) => ({
            ...currentForm,
            slots: [...currentForm.slots, createSlotForm(currentForm.slots.length)],
        }));
    }

    /* Creates a slot for every placeholder that has none, in the order they appear. Typing
    {subject} and then typing "subject" again into a slot card is two chances to disagree, and
    a disagreement renders as an empty string with nothing to say why. */
    function addMissingSlots() {
        setForm((currentForm) => ({
            ...currentForm,
            slots: [
                ...currentForm.slots,
                ...getMissingSlotIds(currentForm).map((slotId, index) => ({
                    ...createSlotForm(currentForm.slots.length + index),
                    id: slotId,
                })),
            ],
        }));
    }

    function removeSlot(formId: string) {
        setForm((currentForm) => ({
            ...currentForm,
            slots: currentForm.slots.filter((slot) => slot.formId !== formId),
        }));
    }

    /* Slot order is resolution order, so this is not cosmetic: it decides which slots a
    dependency can see and which morpheme a link agrees with. Moving a slot above something it
    depends on is allowed rather than blocked — the reference is still what the author meant, and
    SlotOrderWarnings says so — because a move refused with no explanation is worse than a move
    that reports what it broke. */
    function moveSlot(formId: string, direction: -1 | 1) {
        setForm((currentForm) => {
            const indexToMove = currentForm.slots.findIndex((slot) => slot.formId === formId);
            const nextIndex = indexToMove + direction;

            if (indexToMove === -1 || nextIndex < 0 || nextIndex >= currentForm.slots.length) {
                return currentForm;
            }

            const nextSlots = [...currentForm.slots];
            const [movedSlot] = nextSlots.splice(indexToMove, 1);
            nextSlots.splice(nextIndex, 0, movedSlot);

            return { ...currentForm, slots: nextSlots };
        });
    }

    function loadSelectedTemplate() {
        const constructionTemplate = constructionTemplates.find((template) =>
            template.getId() === selectedConstructionTemplateId
        );

        if (constructionTemplate === undefined) return;

        const patternTemplate = patternTemplates.find((template) =>
            constructionTemplate.getPatternTemplateIds().includes(template.getId())
        );

        if (patternTemplate === undefined) return;

        setForm((currentForm) => ({
            ...currentForm,
            id: currentForm.id || patternTemplate.getId().replace(/Template$/i, ""),
            constructionType: patternTemplate.getConstructionType(),
            koreanTemplate: patternTemplate.getDefaultKoreanTemplate(),
            englishTemplate: patternTemplate.getDefaultEnglishTemplate(),
            englishTemplatesByVariant: deepCopy(patternTemplate.getDefaultEnglishTemplatesByVariant()),
            tags: deepCopy(patternTemplate.getDefaultTags()),
            notes: patternTemplate.getNotes(),
            slots: deepCopy(patternTemplate.getTemplateSlots()).map(patternTemplateSlotToForm),
        }));
    }

    function saveCurrentAsTemplate() {
        const normalizedTemplateId = templateSaveId.trim() || `${form.id.trim() || "pattern"}Template`;
        const patternTemplateId = normalizedTemplateId.endsWith("PatternTemplate")
            ? normalizedTemplateId
            : `${normalizedTemplateId}PatternTemplate`;
        const constructionTemplateId = normalizedTemplateId.endsWith("ConstructionTemplate")
            ? normalizedTemplateId
            : `${normalizedTemplateId}ConstructionTemplate`;

        const existingConstructionTemplate = constructionTemplates.find((template) =>
            template.getId() === constructionTemplateId
        );
        const existingPatternTemplate = patternTemplates.find((template) =>
            template.getId() === patternTemplateId
        );

        onSaveTemplate({
            patternTemplate: new EnginePatternTemplate(
                patternTemplateId,
                form.constructionType.trim(),
                form.koreanTemplate.trim(),
                form.englishTemplate.trim(),
                deepCopy(form.slots.map(patternTemplateSlotFromForm).filter((slot) => slot.id !== "")),
                uniqueSorted(form.slots.flatMap((slot) => slot.alterationDefinitionIds)),
                deepCopy(form.tags),
                [],
                [],
                [],
                true,
                form.notes.trim(),
                deepCopy(form.englishTemplatesByVariant)
            ),
            constructionTemplate: new EngineConstructionTemplate(
                constructionTemplateId,
                form.constructionType.trim(),
                [patternTemplateId],
                [],
                [],
                uniqueSorted(form.slots.map((slot) => slot.role.trim()).filter(Boolean)),
                deepCopy(form.tags),
                [],
                [],
                [],
                true,
                form.notes.trim()
            ),
            originalConstructionTemplateId: existingConstructionTemplate?.getId(),
            originalPatternTemplateId: existingPatternTemplate?.getId(),
        });

        setSelectedConstructionTemplateId(constructionTemplateId);
        setTemplateSaveId(normalizedTemplateId);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit(
            new EnginePattern(
                form.id.trim(),
                form.constructionType.trim(),
                form.koreanTemplate.trim(),
                form.englishTemplate.trim(),
                form.slots.map(slotFromForm).filter((slot) => slot.getId().trim() !== ""),
                form.isEnabled,
                form.tags,
                form.notes.trim(),
                [],
                form.englishTemplatesByVariant
            ),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Pattern" : "Edit Pattern"} footer={<ModalFooter formId="engine-pattern-form" onClose={onClose} />}>
            <form id="engine-pattern-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <section className={styles.templateControlBar}>
                    <label className={styles.formField}>
                        Load Construction Template
                        <select value={selectedConstructionTemplateId} onChange={(event) => setSelectedConstructionTemplateId(event.target.value)}>
                            <option value="">Choose a template...</option>
                            {templateOptions.map((template) => (
                                <option key={template.getId()} value={template.getId()}>
                                    {template.getId()} · {template.getConstructionType()}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={loadSelectedTemplate} disabled={selectedConstructionTemplateId === ""}>
                        Load
                    </button>
                    <label className={styles.formField}>
                        Save Current As
                        <input value={templateSaveId} onChange={(event) => setTemplateSaveId(event.target.value)} placeholder="template id" />
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={saveCurrentAsTemplate}>
                        {willOverwriteTemplate ? "Replace Template" : "Save Template"}
                    </button>
                    {/* Saving over an existing id has always replaced it outright. The only
                    thing missing was being told before it happened. */}
                    {willOverwriteTemplate ? (
                        <span className={styles.templateOverwriteWarning}>
                            Replaces the existing {templateSaveId.trim()} template.
                        </span>
                    ) : null}
                </section>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <SelectField label="Construction Type" name="constructionType" value={form.constructionType} options={constructionTypeOptions} onChange={handleChange} required />
                </div>
                <Field label="Korean Template" name="koreanTemplate" value={form.koreanTemplate} onChange={handleChange} required />
                <TemplateWithSlotChips template={form.koreanTemplate} className={styles.templatePreview} />
                <Field label="English Template" name="englishTemplate" value={form.englishTemplate} onChange={handleChange} required />
                <TemplateWithSlotChips template={form.englishTemplate} className={styles.templatePreview} />
                <TemplateReconciliation form={form} onAddMissingSlots={addMissingSlots} />
                {/* Korean marks tense on the verb; English marks it with a different word, so a
                pattern whose tense is rolled needs one English line per tense. Politeness needs
                none — English does not mark it. Anything left blank uses the template above. */}
                <div className={styles.variantTemplateBlock}>
                    <strong>English by tense</strong>
                    <span className={styles.slotLockHint}>
                        Leave blank to reuse the English template above.
                    </span>
                    {englishVariantKeys.map((variantKey) => (
                        <label key={variantKey} className={styles.formField}>
                            {variantKey.replace("tense:", "")}
                            <input
                                value={form.englishTemplatesByVariant[variantKey] ?? ""}
                                placeholder={form.englishTemplate}
                                onChange={(event) => setForm((currentForm) => ({
                                    ...currentForm,
                                    englishTemplatesByVariant: {
                                        ...currentForm.englishTemplatesByVariant,
                                        [variantKey]: event.target.value,
                                    },
                                }))}
                            />
                        </label>
                    ))}
                </div>
                <TagPicker label="Pattern Tags" selectedTags={form.tags} availableTags={availableTags} onChange={(tags) => setForm((currentForm) => ({ ...currentForm, tags }))} />
                <div className={styles.slotEditorList}>
                    <div className={styles.slotEditorHeader}>
                        <strong>Slots</strong>
                        <button type="button" className={styles.secondaryButton} onClick={addSlot}>Add Slot</button>
                    </div>
                    <p className={styles.slotLockHint}>
                        Listed in resolution order: each slot can only depend on one above it.
                    </p>
                    <SlotOrderWarnings slots={form.slots} />
                    {form.slots.map((slot, index) => (
                        <SlotEditorCard
                            key={slot.formId}
                            slot={slot}
                            index={index}
                            slots={form.slots}
                            configLists={configLists}
                            morphemes={morphemes}
                            alterationDefinitions={alterationDefinitions}
                            onChange={(updates) => updateSlot(slot.formId, updates)}
                            onRemove={() => removeSlot(slot.formId)}
                            onMove={(direction) => moveSlot(slot.formId, direction)}
                        />
                    ))}
                </div>
                <label className={styles.formField}>
                    Notes
                    <textarea name="notes" value={form.notes} onChange={handleChange} rows={3} />
                </label>
                <label className={styles.checkboxLabel}>
                    <input type="checkbox" name="isEnabled" checked={form.isEnabled} onChange={handleChange} />
                    <span>Enabled</span>
                </label>
            </form>
        </Modal>
    );
}

function withCurrentValue(options: string[], currentValue: string): string[] {
    const trimmedValue = currentValue.trim();

    return trimmedValue === "" || options.includes(trimmedValue)
        ? options
        : [...options, trimmedValue];
}

function SlotEditorCard({
    slot,
    index,
    slots,
    configLists,
    morphemes,
    alterationDefinitions,
    onChange,
    onRemove,
    onMove,
}: {
    slot: SlotFormState;
    index: number;
    slots: SlotFormState[];
    configLists: ConfigListMap;
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    onChange: (updates: Partial<SlotFormState>) => void;
    onRemove: () => void;
    onMove: (direction: -1 | 1) => void;
}) {
    const categoryOptions = configValues(configLists, "morphemeCategories", slot.category);
    const roleOptions = configValues(configLists, "slotRoles", slot.role);
    const linkedSlotOptions = slots
        .map((candidate) => candidate.id.trim())
        .filter((slotId) => slotId !== "" && slotId !== slot.id);
    /* Slots resolve top to bottom, so only the ones above this card have an answer by the
    time the dependency is checked. Offering the rest would let the editor build a reference
    that silently keeps this slot out of every sentence. */
    const requiresSlotOptions = slots
        .slice(0, index)
        .map((candidate) => candidate.id.trim())
        .filter((slotId) => slotId !== "" && slotId !== slot.id);
    const fallbackOptions = uniqueSorted([
        ...morphemes.map((morpheme) => morpheme.getId()),
        ...(slot.fallbackMorphemeId ? [slot.fallbackMorphemeId] : []),
    ]);
    /* Reordering can leave a reference pointing at a slot that is now below this one, which the
    lists above deliberately stop offering. The stale value is added back so the select keeps
    displaying it: dropped from the options it renders blank, hiding the very setting
    SlotOrderWarnings is complaining about and leaving no way to see what to change. */
    const requiresOptions = withCurrentValue(requiresSlotOptions, slot.requiresSlotId);
    const excludedByOptions = withCurrentValue(requiresSlotOptions, slot.excludedBySlotId);
    /* Same upward-only rule: the slot it must differ from has to have resolved already. */
    const differentFromOptions = withCurrentValue(requiresSlotOptions, slot.differentFromSlotId);
    const linkedOptions = withCurrentValue(linkedSlotOptions, slot.linkedSlotId);
    const alterationOptions = uniqueSorted([
        ...alterationDefinitions.map((definition) => definition.id),
        ...slot.alterationDefinitionIds,
    ]);
    const slotKindOptions: EngineSlotKind[] = ["morpheme", "literal"];
    const showNumericFields = shouldShowNumericFields(
        configLists,
        slot.category,
        slot.requiredNumberSystem !== "" ||
        slot.minNumericValue !== "" ||
        slot.maxNumericValue !== ""
    );

    function handleSlotChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        onChange({
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        } as Partial<SlotFormState>);
    }

    /* A literal carries its own text, so every lexicon filter below is inert for it. They are
    hidden rather than disabled: leaving a category or a tag picker on screen invites the
    reader to believe it still narrows something. */
    if (slot.kind === "literal") {
        return (
            <section className={styles.slotEditorCard}>
                <SlotCardHeader
                    slot={slot}
                    index={index}
                    slotCount={slots.length}
                    removeMessage={<>Drops this literal slot from the pattern draft. Cancelling the editor afterwards would discard your other edits too.</>}
                    onRemove={onRemove}
                    onMove={onMove}
                />
                <div className={styles.slotGrid}>
                    <Field label="Slot Id" name="id" value={slot.id} onChange={handleSlotChange} required />
                    <SelectField label="Kind" name="kind" value={slot.kind} options={slotKindOptions} onChange={handleSlotChange} required />
                    <Field label="Korean Text" name="literalKorean" value={slot.literalKorean} onChange={handleSlotChange} />
                    <Field label="English Text" name="literalEnglish" value={slot.literalEnglish} onChange={handleSlotChange} />
                    <SelectField label="Requires Slot" name="requiresSlotId" value={slot.requiresSlotId} options={requiresOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Excluded By Slot" name="excludedBySlotId" value={slot.excludedBySlotId} options={excludedByOptions} onChange={handleSlotChange} allowEmpty />
                    <label className={styles.formField}>
                        Chance To Include
                        <input name="chanceToInclude" type="number" min="0" max="1" step="0.01" value={slot.chanceToInclude} onChange={handleSlotChange} />
                    </label>
                </div>
                <p className={styles.slotLockHint}>
                    Fixed text written on this pattern rather than drawn from the lexicon. Leave a
                    side blank to contribute nothing to that template. Set Requires Slot so the text
                    leaves with the word it belongs to.
                </p>
                {/* A literal draws from no pool, so it takes the slot-level note and nothing
                keyed by morpheme. */}
                <label className={styles.formField}>
                    Learner Note
                    <textarea name="learnerNote" value={slot.learnerNote} onChange={handleSlotChange} rows={2} />
                </label>
                <label className={styles.formField}>
                    Slot Notes
                    <textarea name="notes" value={slot.notes} onChange={handleSlotChange} rows={2} />
                </label>
            </section>
        );
    }

    return (
        <section className={styles.slotEditorCard}>
            <SlotCardHeader
                slot={slot}
                index={index}
                slotCount={slots.length}
                removeMessage={<>Drops this slot and everything configured on it from the pattern draft. Cancelling the editor afterwards would discard your other edits too.</>}
                onRemove={onRemove}
                onMove={onMove}
            />
            <div className={styles.slotGrid}>
                <Field label="Slot Id" name="id" value={slot.id} onChange={handleSlotChange} required />
                <SelectField label="Kind" name="kind" value={slot.kind} options={slotKindOptions} onChange={handleSlotChange} required />
                <SelectField label="Category" name="category" value={slot.category} options={categoryOptions} onChange={handleSlotChange} required />
                <SelectField label="Role" name="role" value={slot.role} options={roleOptions} onChange={handleSlotChange} required />
                <label className={styles.formField}>
                    Chance To Include
                    <input name="chanceToInclude" type="number" min="0" max="1" step="0.01" value={slot.chanceToInclude} onChange={handleSlotChange} />
                </label>
                <SelectField label="Linked Slot" name="linkedSlotId" value={slot.linkedSlotId} options={linkedOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Requires Slot" name="requiresSlotId" value={slot.requiresSlotId} options={requiresOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Excluded By Slot" name="excludedBySlotId" value={slot.excludedBySlotId} options={excludedByOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Different From Slot" name="differentFromSlotId" value={slot.differentFromSlotId} options={differentFromOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Fallback Morpheme" name="fallbackMorphemeId" value={slot.fallbackMorphemeId} options={fallbackOptions} onChange={handleSlotChange} allowEmpty />
                {showNumericFields ? (
                    <>
                        <SelectField label="Required Number System" name="requiredNumberSystem" value={slot.requiredNumberSystem} options={numberSystemOptions} onChange={handleSlotChange} allowEmpty />
                        <label className={styles.formField}>
                            Min Numeric Value
                            <input name="minNumericValue" type="number" value={slot.minNumericValue} onChange={handleSlotChange} />
                        </label>
                        <label className={styles.formField}>
                            Max Numeric Value
                            <input name="maxNumericValue" type="number" value={slot.maxNumericValue} onChange={handleSlotChange} />
                        </label>
                    </>
                ) : null}
            </div>
            <AlterationChainPicker
                alterationDefinitionIds={slot.alterationDefinitionIds}
                alterationOptions={alterationOptions}
                alterationDefinitions={alterationDefinitions}
                onChange={(alterationDefinitionIds) => onChange({ alterationDefinitionIds })}
            />
            <div className={styles.checkboxGroup}>
                <label className={styles.checkboxLabel}>
                    <input type="checkbox" name="isRequired" checked={slot.isRequired} onChange={handleSlotChange} />
                    <span>Required</span>
                </label>
            </div>
            <TagPicker
                label="Allowed Morphemes"
                selectedTags={slot.allowedMorphemeIds}
                availableTags={morphemes
                    .filter((morpheme) => slot.category === "" || morpheme.getCategory() === slot.category)
                    .map((morpheme) => morpheme.getId())}
                onChange={(allowedMorphemeIds) => onChange({ allowedMorphemeIds })}
            />
            {slot.allowedMorphemeIds.length > 0 ? (
                <p className={styles.slotLockHint}>
                    {slot.allowedTags.length > 0
                        ? "These morphemes are always allowed, in addition to anything matching the allowed tags below."
                        : "With no allowed tags set, this slot draws only from the morphemes named above."}
                </p>
            ) : null}
            <div className={styles.twoColumnForm}>
                <TagPicker label="Allowed Tags" selectedTags={slot.allowedTags} availableTags={configLists.tags ?? []} onChange={(allowedTags) => onChange({ allowedTags })} />
                <TagPicker label="Blocked Tags" selectedTags={slot.blockedTags} availableTags={configLists.tags ?? []} onChange={(blockedTags) => onChange({ blockedTags })} />
            </div>
            <label className={styles.formField}>
                Learner Note
                <textarea name="learnerNote" value={slot.learnerNote} onChange={handleSlotChange} rows={2} />
            </label>
            <SlotLearnerNotesSection
                slot={slot}
                morphemes={morphemes}
                onChange={onChange}
            />
            <label className={styles.formField}>
                Slot Notes
                <textarea name="notes" value={slot.notes} onChange={handleSlotChange} rows={2} />
            </label>
        </section>
    );
}

/* One note per word, over the pool this slot actually resolves to.

The list is derived rather than typed, which makes it two things at once: the editor for
per-word notes, and the only view anywhere of what a slot's filters add up to. An empty pool or
one two hundred words wide is visible here instead of being inferred from generating repeatedly.

Eligibility comes from the engine's own function. Rebuilding it here would drift in exactly the
places the rules are least obvious — named morphemes bypassing tag rules, allowed tags matching
on all rather than any, the fallback admitted on structure alone. */
function SlotLearnerNotesSection({
    slot,
    morphemes,
    onChange,
}: {
    slot: SlotFormState;
    morphemes: EngineMorpheme[];
    onChange: (updates: Partial<SlotFormState>) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");

    /* Read off the form rather than the saved slot, so narrowing a tag re-derives the pool
    before the pattern is saved. One pass over the lexicon per render is cheaper than keeping a
    memo honest about which of the nine filtering fields it depends on. */
    const eligibleMorphemes = getEligibleMorphemesForSlot(slotFromForm(slot), morphemes);

    const notes = slot.learnerNotesByMorphemeId;
    const eligibleMorphemeIds = new Set(eligibleMorphemes.map((morpheme) => morpheme.getId()));

    /* A note whose word has left the pool is kept rather than dropped — narrowing the tags to
    try something is not a decision to throw the writing away — but it is listed apart, because
    it can no longer fire. */
    const orphanedMorphemeIds = Object.keys(notes)
        .filter((morphemeId) => !eligibleMorphemeIds.has(morphemeId))
        .sort();

    const activeNoteCount = eligibleMorphemes.filter((morpheme) =>
        (notes[morpheme.getId()] ?? "") !== ""
    ).length;

    const normalizedSearch = search.trim().toLowerCase();
    const visibleMorphemes = eligibleMorphemes
        .filter((morpheme) =>
            normalizedSearch === "" ||
            morpheme.getId().toLowerCase().includes(normalizedSearch) ||
            morpheme.getKorean().toLowerCase().includes(normalizedSearch) ||
            morpheme.getEnglish().toLowerCase().includes(normalizedSearch)
        )
        /* Words already carrying a note come first, so returning to a slot shows what was
        written rather than wherever it fell in the lexicon. */
        .sort((firstMorpheme, secondMorpheme) => {
            const firstHasNote = (notes[firstMorpheme.getId()] ?? "") !== "";
            const secondHasNote = (notes[secondMorpheme.getId()] ?? "") !== "";

            if (firstHasNote === secondHasNote) {
                return 0;
            }

            return firstHasNote ? -1 : 1;
        });

    function setNoteForMorpheme(morphemeId: string, note: string) {
        const nextNotes = { ...notes };

        if (note.trim() === "") {
            delete nextNotes[morphemeId];
        } else {
            nextNotes[morphemeId] = note;
        }

        onChange({ learnerNotesByMorphemeId: nextNotes });
    }

    return (
        <div className={styles.learnerNotesSection}>
            <button
                type="button"
                className={styles.learnerNotesToggle}
                onClick={() => setIsOpen((currentIsOpen) => !currentIsOpen)}
            >
                <span>Learner Notes</span>
                <small>
                    {activeNoteCount === 0
                        ? `${eligibleMorphemes.length} word${eligibleMorphemes.length === 1 ? "" : "s"} in pool`
                        : `${activeNoteCount} note${activeNoteCount === 1 ? "" : "s"} · ${eligibleMorphemes.length} in pool`}
                    {orphanedMorphemeIds.length === 0 ? "" : ` · ${orphanedMorphemeIds.length} inactive`}
                </small>
            </button>

            {isOpen ? (
                <>
                    {eligibleMorphemes.length === 0 ? (
                        <p className={styles.slotLockHint}>
                            No morpheme matches this slot, so it can only ever produce its fallback
                            or nothing at all. Widen the category or the tags above.
                        </p>
                    ) : null}

                    {eligibleMorphemes.length > 30 ? (
                        <input
                            className={styles.learnerNotesSearch}
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Filter pool..."
                        />
                    ) : null}

                    <div className={styles.learnerNoteRows}>
                        {visibleMorphemes.map((morpheme) => (
                            <label key={morpheme.getId()} className={styles.learnerNoteRow}>
                                <span className={styles.learnerNoteRowLabel}>
                                    <strong>{morpheme.getKorean() || morpheme.getId()}</strong>
                                    <small>{morpheme.getId()}</small>
                                    {/* The word's own note, so the same caveat does not get typed
                                    into the twentieth slot that could pick it. */}
                                    {morpheme.getLearnerNote() === "" ? null : (
                                        <em className={styles.learnerNoteInherited}>
                                            word note: {morpheme.getLearnerNote()}
                                        </em>
                                    )}
                                </span>
                                <input
                                    value={notes[morpheme.getId()] ?? ""}
                                    onChange={(event) => setNoteForMorpheme(morpheme.getId(), event.target.value)}
                                    placeholder="Note shown when this slot picks this word"
                                />
                            </label>
                        ))}
                    </div>

                    {orphanedMorphemeIds.length > 0 ? (
                        <>
                            <p className={styles.slotLockHint}>
                                Inactive — these words no longer match this slot, so their notes
                                cannot fire. Kept in case the filters widen again.
                            </p>
                            <div className={styles.learnerNoteRows}>
                                {orphanedMorphemeIds.map((morphemeId) => (
                                    <label key={morphemeId} className={styles.learnerNoteRowInactive}>
                                        <span className={styles.learnerNoteRowLabel}>
                                            <strong>{morphemeId}</strong>
                                        </span>
                                        <input
                                            value={notes[morphemeId] ?? ""}
                                            onChange={(event) => setNoteForMorpheme(morphemeId, event.target.value)}
                                        />
                                    </label>
                                ))}
                            </div>
                        </>
                    ) : null}
                </>
            ) : null}
        </div>
    );
}

/* Shared by both slot kinds, which differ in everything below the header and in nothing above
it. The position is shown because it is the slot's resolution order, not a list index: it decides
what this slot's dependencies are allowed to name. */
function SlotCardHeader({
    slot,
    index,
    slotCount,
    removeMessage,
    onRemove,
    onMove,
}: {
    slot: SlotFormState;
    index: number;
    slotCount: number;
    removeMessage: ReactNode;
    onRemove: () => void;
    onMove: (direction: -1 | 1) => void;
}) {
    const slotLabel = slot.id || `Slot ${index + 1}`;

    return (
        <div className={styles.slotCardHeader}>
            <strong>{index + 1}. {slotLabel}</strong>
            <div className={styles.valueActions}>
                <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={index === 0}
                    onClick={() => onMove(-1)}
                >
                    Up
                </button>
                <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={index === slotCount - 1}
                    onClick={() => onMove(1)}
                >
                    Down
                </button>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title={`Remove ${slotLabel}?`}
                    message={removeMessage}
                    onConfirmed={onRemove}
                />
            </div>
        </div>
    );
}

function AlterationChainPicker({
    alterationDefinitionIds,
    alterationOptions,
    alterationDefinitions,
    onChange,
}: {
    alterationDefinitionIds: string[];
    alterationOptions: string[];
    alterationDefinitions: EngineAlterationDefinition[];
    onChange: (alterationDefinitionIds: string[]) => void;
}) {
    const [selectedAlterationId, setSelectedAlterationId] = useState("");
    const definitionsById = new Map(alterationDefinitions.map((definition) => [definition.id, definition]));
    const availableOptions = alterationOptions.filter((option) =>
        !alterationDefinitionIds.includes(option)
    );

    function addAlteration() {
        if (selectedAlterationId === "") return;

        onChange([...alterationDefinitionIds, selectedAlterationId]);
        setSelectedAlterationId("");
    }

    function removeAlteration(indexToRemove: number) {
        onChange(alterationDefinitionIds.filter((_, index) => index !== indexToRemove));
    }

    function moveAlteration(indexToMove: number, direction: -1 | 1) {
        const nextIndex = indexToMove + direction;

        if (nextIndex < 0 || nextIndex >= alterationDefinitionIds.length) {
            return;
        }

        const nextIds = [...alterationDefinitionIds];
        const [movedId] = nextIds.splice(indexToMove, 1);
        nextIds.splice(nextIndex, 0, movedId);
        onChange(nextIds);
    }

    return (
        <div className={styles.chainPicker}>
            <span className={styles.tagPickerLabel}>Alteration Chain</span>
            <div className={styles.chainAddRow}>
                <select value={selectedAlterationId} onChange={(event) => setSelectedAlterationId(event.target.value)}>
                    <option value="">Select alteration...</option>
                    {availableOptions.map((option) => {
                        const definition = definitionsById.get(option);

                        return (
                            <option key={option} value={option}>
                                {definition === undefined ? option : `${option} · ${definition.korean}`}
                            </option>
                        );
                    })}
                </select>
                <button type="button" className={styles.secondaryButton} onClick={addAlteration}>Add</button>
            </div>
            {alterationDefinitionIds.length === 0 ? (
                <p className={styles.emptyText}>No alteration chain.</p>
            ) : (
                <div className={styles.chainList}>
                    {alterationDefinitionIds.map((alterationDefinitionId, index) => {
                        const definition = definitionsById.get(alterationDefinitionId);

                        return (
                            <div key={`${alterationDefinitionId}-${index}`} className={styles.chainItem}>
                                <span className={styles.chip}>
                                    {index + 1}. {alterationDefinitionId}
                                    {definition?.korean ? <small className={styles.chainKoreanHint}>{definition.korean}</small> : null}
                                </span>
                                <div className={styles.valueActions}>
                                    <button type="button" className={styles.secondaryButton} disabled={index === 0} onClick={() => moveAlteration(index, -1)}>Up</button>
                                    <button type="button" className={styles.secondaryButton} disabled={index === alterationDefinitionIds.length - 1} onClick={() => moveAlteration(index, 1)}>Down</button>
                                    <DangerButton
                                        label="Remove"
                                        confirmLabel="Remove"
                                        title={`Remove ${alterationDefinitionId} from the chain?`}
                                        message={<>Takes it out of this slot's alteration order. You can add it back from the picker.</>}
                                        onConfirmed={() => removeAlteration(index)}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function MorphemeEditorModal({
    modal,
    configLists,
    naturalnessTags,
    morphemeTemplates,
    onClose,
    onSubmit,
    onSaveTemplate,
}: {
    modal: Extract<EditorModal, { kind: "morpheme" }>;
    configLists: ConfigListMap;
    naturalnessTags: string[];
    morphemeTemplates: EngineMorphemeTemplate[];
    onClose: () => void;
    onSubmit: (morpheme: EngineMorpheme, originalId?: string) => void;
    onSaveTemplate: (payload: MorphemeTemplateSavePayload) => void;
}) {
    const originalId = modal.morpheme?.getId();
    const [form, setForm] = useState<MorphemeFormState>(() => ({
        id: modal.morpheme?.getId() ?? "",
        korean: modal.morpheme?.getKorean() ?? "",
        english: modal.morpheme?.getEnglish() ?? "",
        category: modal.morpheme?.getCategory() ?? "",
        tags: modal.morpheme?.getTags() ?? [],
        naturalnessTags: modal.morpheme?.getNaturalnessTags() ?? [],
        isEnabled: modal.morpheme?.getIsEnabled() ?? true,
        formalities: modal.morpheme?.getFormalities() ?? [],
        numberSystem: modal.morpheme?.getNumberSystem() ?? "",
        numericValue: modal.morpheme?.getNumericValue() === null || modal.morpheme?.getNumericValue() === undefined
            ? ""
            : String(modal.morpheme.getNumericValue()),
        notes: modal.morpheme?.getNotes() ?? "",
        learnerNote: modal.morpheme?.getLearnerNote() ?? "",
    }));
    const [selectedMorphemeTemplateId, setSelectedMorphemeTemplateId] = useState("");
    const [templateSaveId, setTemplateSaveId] = useState("");
    const willOverwriteTemplate = morphemeTemplates.some((template) =>
        template.getId() === templateSaveId.trim()
    );
    const categoryOptions = configValues(configLists, "morphemeCategories", form.category);
    const templateOptions = morphemeTemplates.filter((template) => template.getIsEnabled());

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
    }

    function loadSelectedTemplate() {
        const morphemeTemplate = morphemeTemplates.find((template) =>
            template.getId() === selectedMorphemeTemplateId
        );

        if (morphemeTemplate === undefined) return;

        /* formalities, not formality: the key written here used to be one the form does not
        have, so a template's speech levels were silently dropped on every load. */
        setForm((currentForm) => ({
            ...currentForm,
            category: morphemeTemplate.getCategory(),
            tags: deepCopy(morphemeTemplate.getDefaultTags()),
            naturalnessTags: deepCopy(morphemeTemplate.getDefaultNaturalnessTags()),
            formalities: deepCopy(morphemeTemplate.getDefaultFormalities()),
            isEnabled: morphemeTemplate.getDefaultIsEnabled(),
            notes: currentForm.notes || morphemeTemplate.getNotes(),
        }));
    }

    function saveCurrentAsTemplate() {
        const normalizedTemplateId = templateSaveId.trim() || `${form.category.trim() || form.id.trim() || "morpheme"}Template`;
        const morphemeTemplateId = normalizedTemplateId.endsWith("MorphemeTemplate")
            ? normalizedTemplateId
            : `${normalizedTemplateId}MorphemeTemplate`;
        const existingMorphemeTemplate = morphemeTemplates.find((template) =>
            template.getId() === morphemeTemplateId
        );

        onSaveTemplate({
            morphemeTemplate: new EngineMorphemeTemplate(
                morphemeTemplateId,
                form.category.trim(),
                deepCopy(form.tags),
                deepCopy(form.naturalnessTags),
                deepCopy(form.formalities),
                form.isEnabled,
                [],
                ["id", "korean", "english"],
                true,
                form.notes.trim()
            ),
            originalMorphemeTemplateId: existingMorphemeTemplate?.getId(),
        });

        setSelectedMorphemeTemplateId(morphemeTemplateId);
        setTemplateSaveId(normalizedTemplateId);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit(
            new EngineMorpheme({
                id: form.id.trim(),
                korean: form.korean.trim(),
                english: form.english.trim(),
                category: form.category.trim(),
                tags: form.tags,
                naturalnessTags: form.naturalnessTags,
                isEnabled: form.isEnabled,
                formalities: form.formalities,
                numberSystem: form.numberSystem || null,
                numericValue: parseOptionalNumber(form.numericValue),
                notes: form.notes.trim(),
                learnerNote: form.learnerNote.trim(),
            }),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Morpheme" : "Edit Morpheme"} footer={<ModalFooter formId="engine-morpheme-form" onClose={onClose} />}>
            <form id="engine-morpheme-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <section className={styles.templateControlBar}>
                    <label className={styles.formField}>
                        Load Morpheme Template
                        <select value={selectedMorphemeTemplateId} onChange={(event) => setSelectedMorphemeTemplateId(event.target.value)}>
                            <option value="">Choose a template...</option>
                            {templateOptions.map((template) => (
                                <option key={template.getId()} value={template.getId()}>
                                    {template.getId()} · {template.getCategory()}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={loadSelectedTemplate} disabled={selectedMorphemeTemplateId === ""}>
                        Load
                    </button>
                    <label className={styles.formField}>
                        Save Current As
                        <input value={templateSaveId} onChange={(event) => setTemplateSaveId(event.target.value)} placeholder="template id" />
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={saveCurrentAsTemplate}>
                        {willOverwriteTemplate ? "Replace Template" : "Save Template"}
                    </button>
                    {/* Saving over an existing id has always replaced it outright. The only
                    thing missing was being told before it happened. */}
                    {willOverwriteTemplate ? (
                        <span className={styles.templateOverwriteWarning}>
                            Replaces the existing {templateSaveId.trim()} template.
                        </span>
                    ) : null}
                </section>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <SelectField label="Category" name="category" value={form.category} options={categoryOptions} onChange={handleChange} required />
                </div>
                <div className={styles.twoColumnForm}>
                    <Field label="Korean" name="korean" value={form.korean} onChange={handleChange} required />
                    <Field label="English" name="english" value={form.english} onChange={handleChange} required />
                </div>
                {shouldShowNumericFields(
                    configLists,
                    form.category,
                    form.numberSystem !== "" || form.numericValue !== ""
                ) ? (
                    <>
                        <SelectField label="Number System" name="numberSystem" value={form.numberSystem} options={numberSystemOptions} onChange={handleChange} allowEmpty />
                        <label className={styles.formField}>
                            Numeric Value
                            <input name="numericValue" type="number" value={form.numericValue} onChange={handleChange} />
                        </label>
                    </>
                ) : null}
                <TagPicker label="Morpheme Tags" selectedTags={form.tags} availableTags={configLists.tags ?? []} onChange={(tags) => setForm((currentForm) => ({ ...currentForm, tags }))} />
                <TagPicker label="Naturalness Tags" selectedTags={form.naturalnessTags} availableTags={naturalnessTags} onChange={(nextNaturalnessTags) => setForm((currentForm) => ({ ...currentForm, naturalnessTags: nextNaturalnessTags }))} />
                <TagPicker
                    label="Speech Levels"
                    selectedTags={form.formalities}
                    availableTags={formalityOptions}
                    onChange={(formalities) => setForm((currentForm) => ({ ...currentForm, formalities: formalities as EngineMorphemeFormality[] }))}
                />
                <p className={styles.slotLockHint}>
                    Which speech levels this word suits. 저 is both polite and formal; 나 is casual
                    only. Leave empty for the usual case — 커피 is 커피 however politely you ask —
                    and the word is admitted at every level.
                </p>
                <div className={styles.checkboxGroup}>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" name="isEnabled" checked={form.isEnabled} onChange={handleChange} />
                        <span>Enabled</span>
                    </label>
                </div>
                <p className={styles.derivedField}>
                    <span className={styles.derivedFieldLabel}>Batchim</span>
                    <span>{describeBatchim(form.korean)}</span>
                </p>
                <label className={styles.formField}>
                    Learner Note
                    <textarea name="learnerNote" value={form.learnerNote} onChange={handleChange} rows={2} />
                </label>
                <p className={styles.slotLockHint}>
                    Shown under any sentence this word appears in. Keep it to what is true of the
                    word everywhere — a caveat that only holds in one construction belongs on that
                    pattern's slot, or it will fire where it is wrong.
                </p>
                <label className={styles.formField}>
                    Notes
                    <textarea name="notes" value={form.notes} onChange={handleChange} rows={3} />
                </label>
            </form>
        </Modal>
    );
}

function AlterationEditorModal({
    modal,
    configLists,
    alterationTemplates,
    variantGroups,
    onClose,
    onSubmit,
    onSaveTemplate,
}: {
    modal: Extract<EditorModal, { kind: "alteration" }>;
    configLists: ConfigListMap;
    alterationTemplates: EngineAlterationTemplate[];
    variantGroups: EngineVariantOptions;
    onClose: () => void;
    onSubmit: (definition: EngineAlterationDefinition, originalId?: string) => void;
    onSaveTemplate: (payload: AlterationTemplateSavePayload) => void;
}) {
    const originalId = modal.definition?.id;
    const [form, setForm] = useState<AlterationFormState>(() => ({
        id: modal.definition?.id ?? "",
        label: modal.definition?.label ?? "",
        korean: modal.definition?.korean ?? "",
        kind: modal.definition?.kind ?? "custom",
        canChangeHostWord: modal.definition?.canChangeHostWord ?? false,
        /* getDefinitionVariants folds the legacy single register field into the speechLevel
        group, so a definition from before variants existed loads with its axis intact. */
        variants: { ...(modal.definition === null ? {} : getDefinitionVariants(modal.definition) ?? {}) },
        notes: modal.definition?.notes ?? "",
        rules: modal.definition?.rules ?? [createRule(0)],
    }));
    const [selectedAlterationTemplateId, setSelectedAlterationTemplateId] = useState("");
    const [templateSaveId, setTemplateSaveId] = useState("");
    const willOverwriteTemplate = alterationTemplates.some((template) =>
        template.getId() === templateSaveId.trim()
    );
    const templateOptions = alterationTemplates.filter((template) => template.getIsEnabled());

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
    }

    function loadSelectedTemplate() {
        const alterationTemplate = alterationTemplates.find((template) =>
            template.getId() === selectedAlterationTemplateId
        );

        if (alterationTemplate === undefined) return;

        /* korean and variants used to be dropped here because the template did not carry them,
        which produced a rule set with no ending attached and no axis to fire on. */
        setForm((currentForm) => ({
            ...currentForm,
            label: currentForm.label || alterationTemplate.getLabel(),
            korean: currentForm.korean || alterationTemplate.getDefaultKorean(),
            kind: alterationTemplate.getDefaultKind(),
            canChangeHostWord: alterationTemplate.getCanChangeHostWord(),
            variants: deepCopy(alterationTemplate.getDefaultVariants()),
            notes: currentForm.notes || alterationTemplate.getNotes(),
            rules: alterationTemplate.getTemplateRules().length > 0
                ? cloneAlterationRules(alterationTemplate.getTemplateRules())
                : currentForm.rules,
        }));
    }

    function saveCurrentAsTemplate() {
        const normalizedTemplateId = templateSaveId.trim() || `${form.id.trim() || form.kind || "alteration"}Template`;
        const alterationTemplateId = normalizedTemplateId.endsWith("AlterationTemplate")
            ? normalizedTemplateId
            : `${normalizedTemplateId}AlterationTemplate`;
        const existingAlterationTemplate = alterationTemplates.find((template) =>
            template.getId() === alterationTemplateId
        );
        const operationTypesForTemplate = getAlterationOperationTypes(form.rules);

        onSaveTemplate({
            alterationTemplate: new EngineAlterationTemplate(
                alterationTemplateId,
                form.label.trim() || form.id.trim() || alterationTemplateId,
                form.kind,
                getAlterationDefaultTarget(form.rules),
                form.canChangeHostWord,
                getAlterationConditionTypes(form.rules),
                operationTypesForTemplate,
                operationTypesForTemplate,
                true,
                form.notes.trim(),
                cloneAlterationRules(form.rules),
                form.korean.trim(),
                deepCopy(form.variants)
            ),
            originalAlterationTemplateId: existingAlterationTemplate?.getId(),
        });

        setSelectedAlterationTemplateId(alterationTemplateId);
        setTemplateSaveId(normalizedTemplateId);
    }

    function updateRule(ruleIndex: number, updates: Partial<EngineAlterationRule>) {
        setForm((currentForm) => ({
            ...currentForm,
            rules: currentForm.rules.map((rule, index) =>
                index === ruleIndex ? { ...rule, ...updates } : rule
            ),
        }));
    }

    function addRule() {
        setForm((currentForm) => ({
            ...currentForm,
            rules: [...currentForm.rules, createRule(currentForm.rules.length)],
        }));
    }

    function removeRule(ruleIndex: number) {
        setForm((currentForm) => ({
            ...currentForm,
            rules: currentForm.rules.filter((_, index) => index !== ruleIndex),
        }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        onSubmit({
            id: form.id.trim(),
            label: form.label.trim(),
            korean: form.korean.trim(),
            kind: form.kind,
            canChangeHostWord: form.canChangeHostWord,
            variants: pruneDefinitionVariants(form.variants),
            notes: form.notes.trim(),
            rules: form.rules,
        }, originalId);
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Alteration Rule" : "Edit Alteration Rule"} footer={<ModalFooter formId="engine-alteration-form" onClose={onClose} />}>
            <form id="engine-alteration-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <section className={styles.templateControlBar}>
                    <label className={styles.formField}>
                        Load Alteration Template
                        <select value={selectedAlterationTemplateId} onChange={(event) => setSelectedAlterationTemplateId(event.target.value)}>
                            <option value="">Choose a template...</option>
                            {templateOptions.map((template) => (
                                <option key={template.getId()} value={template.getId()}>
                                    {template.getId()} · {template.getDefaultKind()}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={loadSelectedTemplate} disabled={selectedAlterationTemplateId === ""}>
                        Load
                    </button>
                    <label className={styles.formField}>
                        Save Current As
                        <input value={templateSaveId} onChange={(event) => setTemplateSaveId(event.target.value)} placeholder="template id" />
                    </label>
                    <button type="button" className={styles.secondaryButton} onClick={saveCurrentAsTemplate}>
                        {willOverwriteTemplate ? "Replace Template" : "Save Template"}
                    </button>
                    {/* Saving over an existing id has always replaced it outright. The only
                    thing missing was being told before it happened. */}
                    {willOverwriteTemplate ? (
                        <span className={styles.templateOverwriteWarning}>
                            Replaces the existing {templateSaveId.trim()} template.
                        </span>
                    ) : null}
                </section>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <Field label="English Label" name="label" value={form.label} onChange={handleChange} required />
                </div>
                <div className={styles.twoColumnForm}>
                    <Field label="Korean" name="korean" value={form.korean} onChange={handleChange} required />
                    <label className={styles.formField}>
                        Kind
                        <select name="kind" value={form.kind} onChange={handleChange}>
                            <option value="conjugation">conjugation</option>
                            <option value="particle">particle</option>
                            <option value="ending">ending</option>
                            <option value="connector">connector</option>
                            <option value="quotative">quotative</option>
                            <option value="custom">custom</option>
                        </select>
                    </label>
                </div>
                <div className={styles.twoColumnForm}>
                    {getEditableVariantGroups(variantGroups, Object.keys(form.variants)).map((group) => (
                        <label key={group} className={styles.formField}>
                            {`Produces ${group}`}
                            <select
                                value={form.variants[group] ?? ""}
                                onChange={(event) => setForm((currentForm) => ({
                                    ...currentForm,
                                    variants: { ...currentForm.variants, [group]: event.target.value },
                                }))}
                            >
                                <option value=""></option>
                                {(variantGroups[group] ?? []).map((value) => (
                                    <option key={value} value={value}>{value}</option>
                                ))}
                                {/* A value this axis no longer lists still has to appear, or opening
                                the definition would quietly reset it to blank on the next save. */}
                                {form.variants[group] !== undefined &&
                                    form.variants[group] !== "" &&
                                    !(variantGroups[group] ?? []).includes(form.variants[group]) ? (
                                    <option value={form.variants[group]}>{form.variants[group]}</option>
                                ) : null}
                            </select>
                        </label>
                    ))}
                </div>
                <p className={styles.slotLockHint}>
                    Only for definitions that end a sentence. A slot lists every ending it can take
                    and exactly one applies per axis — the one matching what the profile rolled.
                    Leave every axis empty for particles, attributives, and constructions like 고 싶다,
                    which always apply and are closed by whichever ending wins. Endings in one slot
                    must claim the same set of axes: mixing a speechLevel-only ending with a
                    speechLevel-plus-honorific one applies both and yields 있어요세요.
                </p>
                <label className={styles.checkboxLabel}>
                    <input type="checkbox" name="canChangeHostWord" checked={form.canChangeHostWord} onChange={handleChange} />
                    <span>Can change host word</span>
                </label>
                <div className={styles.ruleEditor}>
                    <div className={styles.slotEditorHeader}>
                        <strong>Rules</strong>
                        <button type="button" className={styles.secondaryButton} onClick={addRule}>Add Rule</button>
                    </div>
                    {form.rules.map((rule, index) => (
                        <RuleEditorCard
                            key={`${rule.id}-${index}`}
                            rule={rule}
                            index={index}
                            configLists={configLists}
                            onChange={(updates) => updateRule(index, updates)}
                            onRemove={() => removeRule(index)}
                        />
                    ))}
                </div>
                <label className={styles.formField}>
                    Notes
                    <textarea name="notes" value={form.notes} onChange={handleChange} rows={3} />
                </label>
            </form>
        </Modal>
    );
}

function RuleEditorCard({
    rule,
    index,
    configLists,
    onChange,
    onRemove,
}: {
    rule: EngineAlterationRule;
    index: number;
    configLists: ConfigListMap;
    onChange: (updates: Partial<EngineAlterationRule>) => void;
    onRemove: () => void;
}) {
    function updateCondition(conditionIndex: number, condition: EngineAlterationCondition) {
        onChange({
            conditions: rule.conditions.map((item, index) =>
                index === conditionIndex ? condition : item
            ),
        });
    }

    function updateOperation(operationIndex: number, operation: EngineAlterationOperation) {
        onChange({
            operations: rule.operations.map((item, index) =>
                index === operationIndex ? operation : item
            ),
        });
    }

    return (
        <section className={styles.ruleEditorCard}>
            <div className={styles.ruleCardHeader}>
                <div>
                    <strong>{rule.id || `Rule ${index + 1}`}</strong>
                    <span>Priority {rule.priority} · {rule.conditions.length} conditions · {rule.operations.length} operations</span>
                </div>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title={`Remove ${rule.id || `rule ${index + 1}`}?`}
                    message={<>Drops the rule along with its {rule.conditions.length} condition(s) and {rule.operations.length} operation(s).</>}
                    onConfirmed={onRemove}
                />
            </div>
            <div className={styles.ruleMetaGrid}>
                <label className={styles.formField}>
                    Rule Id
                    <input value={rule.id} onChange={(event) => onChange({ id: event.target.value })} required />
                </label>
                <label className={styles.formField}>
                    Priority
                    <input type="number" value={rule.priority} onChange={(event) => onChange({ priority: Number(event.target.value) || 0 })} />
                </label>
            </div>

            <div className={styles.ruleSubsection}>
                <div className={styles.ruleSubsectionHeader}>
                    <span>
                        <strong>Conditions</strong>
                        <small>All must match before operations run.</small>
                    </span>
                    <button type="button" className={styles.secondaryButton} onClick={() => onChange({ conditions: [...rule.conditions, createCondition()] })}>
                        Add Condition
                    </button>
                </div>
                {rule.conditions.length === 0 ? (
                    <p className={styles.emptyText}>No conditions. This rule will always run if it is reached.</p>
                ) : (
                    rule.conditions.map((condition, conditionIndex) => (
                        <ConditionEditor
                            key={`${rule.id}-condition-${conditionIndex}`}
                            condition={condition}
                            configLists={configLists}
                            onChange={(nextCondition) => updateCondition(conditionIndex, nextCondition)}
                            onRemove={() => onChange({ conditions: rule.conditions.filter((_, index) => index !== conditionIndex) })}
                        />
                    ))
                )}
            </div>

            <div className={styles.ruleSubsection}>
                <div className={styles.ruleSubsectionHeader}>
                    <span>
                        <strong>Operations</strong>
                        <small>Applied in this order to the target text.</small>
                    </span>
                    <button type="button" className={styles.secondaryButton} onClick={() => onChange({ operations: [...rule.operations, createOperation()] })}>
                        Add Operation
                    </button>
                </div>
                {rule.operations.length === 0 ? (
                    <p className={styles.emptyText}>No operations yet.</p>
                ) : (
                    rule.operations.map((operation, operationIndex) => (
                        <OperationEditor
                            key={`${rule.id}-operation-${operationIndex}`}
                            operation={operation}
                            onChange={(nextOperation) => updateOperation(operationIndex, nextOperation)}
                            onRemove={() => onChange({ operations: rule.operations.filter((_, index) => index !== operationIndex) })}
                        />
                    ))
                )}
            </div>

            <label className={styles.formField}>
                Rule Notes
                <textarea value={rule.notes} onChange={(event) => onChange({ notes: event.target.value })} rows={2} />
            </label>
        </section>
    );
}

function ConditionEditor({
    condition,
    configLists,
    onChange,
    onRemove,
}: {
    condition: EngineAlterationCondition;
    configLists: ConfigListMap;
    onChange: (condition: EngineAlterationCondition) => void;
    onRemove: () => void;
}) {
    function updateTarget(target: EngineAlterationTarget) {
        onChange({ ...condition, target } as EngineAlterationCondition);
    }

    return (
        <section className={styles.conditionCard}>
            <div className={styles.compactRuleRow}>
                <label className={styles.formField}>
                    Target
                    <select value={condition.target} onChange={(event) => updateTarget(event.target.value as EngineAlterationTarget)}>
                        {alterationTargets.map((target) => <option key={target} value={target}>{target}</option>)}
                    </select>
                </label>
                <label className={styles.formField}>
                    Condition
                    <select value={condition.type} onChange={(event) => onChange(normalizeCondition(condition, event.target.value as AlterationConditionType))}>
                        {conditionTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                </label>
                <span className={styles.ruleHint}>{conditionDescriptions[condition.type]}</span>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title="Remove this condition?"
                    message={<>Drops the <code>{condition.type}</code> condition on <code>{condition.target}</code>. Removing a condition makes the rule match more broadly, not less.</>}
                    onConfirmed={onRemove}
                />
            </div>
            <div className={styles.ruleValueArea}>
                <ConditionValueEditor condition={condition} configLists={configLists} onChange={onChange} />
            </div>
        </section>
    );
}

function ConditionValueEditor({
    condition,
    configLists,
    onChange,
}: {
    condition: EngineAlterationCondition;
    configLists: ConfigListMap;
    onChange: (condition: EngineAlterationCondition) => void;
}) {
    switch (condition.type) {
        case "categoryIs":
            return (
                <TagPicker
                    label="Categories"
                    selectedTags={condition.values}
                    availableTags={configLists.morphemeCategories ?? []}
                    onChange={(values) => onChange({ ...condition, values })}
                />
            );
        case "hasTag":
        case "lacksTag":
            return (
                <TagPicker
                    label="Tag"
                    selectedTags={condition.value ? [condition.value] : []}
                    availableTags={configLists.tags ?? []}
                    onChange={(tags) => onChange({ ...condition, value: tags.at(-1) ?? "" })}
                />
            );
        case "hasBatchim":
            return (
                <label className={styles.formField}>
                    Value
                    <select value={String(condition.value)} onChange={(event) => onChange({ ...condition, value: event.target.value === "true" })}>
                        <option value="true">true</option>
                        <option value="false">false</option>
                    </select>
                </label>
            );
        case "finalBatchimIs":
        case "finalBatchimIsNot":
        case "baseEndsWith":
        case "stemEndsWith":
            return (
                <ValueListField
                    label="Values"
                    values={condition.values}
                    onChange={(values) => onChange({ ...condition, values })}
                />
            );
    }
}

function OperationEditor({
    operation,
    onChange,
    onRemove,
}: {
    operation: EngineAlterationOperation;
    onChange: (operation: EngineAlterationOperation) => void;
    onRemove: () => void;
}) {
    function updateTarget(target: EngineAlterationTarget) {
        onChange({ ...operation, target } as EngineAlterationOperation);
    }

    return (
        <section className={`${styles.conditionCard} ${styles.operationCard}`}>
            <div className={styles.compactRuleRow}>
                <label className={styles.formField}>
                    Target
                    <select value={operation.target} onChange={(event) => updateTarget(event.target.value as EngineAlterationTarget)}>
                        {alterationTargets.map((target) => <option key={target} value={target}>{target}</option>)}
                    </select>
                </label>
                <label className={styles.formField}>
                    Operation
                    <select value={operation.type} onChange={(event) => onChange(normalizeOperation(operation, event.target.value as AlterationOperationType))}>
                        {operationTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                </label>
                <span className={styles.ruleHint}>{operationDescriptions[operation.type]}</span>
                <DangerButton
                    label="Remove"
                    confirmLabel="Remove"
                    title="Remove this operation?"
                    message={<>Drops the <code>{operation.type}</code> operation on <code>{operation.target}</code>. Operations apply in order, so removing one changes what the rest receive.</>}
                    onConfirmed={onRemove}
                />
            </div>
            <div className={styles.ruleValueArea}>
                <OperationValueEditor operation={operation} onChange={onChange} />
            </div>
        </section>
    );
}

function OperationValueEditor({
    operation,
    onChange,
}: {
    operation: EngineAlterationOperation;
    onChange: (operation: EngineAlterationOperation) => void;
}) {
    switch (operation.type) {
        case "set":
        case "removeEnding":
        case "append":
        case "attachFinalConsonant":
        case "removeFinalBatchim":
            return (
                <label className={`${styles.formField} ${styles.compactValueField}`}>
                    Value
                    <input value={operation.value ?? ""} onChange={(event) => onChange({ ...operation, value: event.target.value })} />
                </label>
            );
        case "replaceEnding":
        case "replaceFinalBatchim":
            return (
                <div className={styles.compactValueGrid}>
                    <label className={`${styles.formField} ${styles.compactValueField}`}>
                        From
                        <input value={operation.from} onChange={(event) => onChange({ ...operation, from: event.target.value })} />
                    </label>
                    <label className={`${styles.formField} ${styles.compactValueField}`}>
                        To
                        <input value={operation.to} onChange={(event) => onChange({ ...operation, to: event.target.value })} />
                    </label>
                </div>
            );
        case "applyAEO":
            return (
                <label className={`${styles.formField} ${styles.compactValueField}`}>
                    Suffix
                    <input value={operation.suffix} onChange={(event) => onChange({ ...operation, suffix: event.target.value })} />
                </label>
            );
    }
}

function ValueListField({
    label,
    values,
    onChange,
}: {
    label: string;
    values: string[];
    onChange: (values: string[]) => void;
}) {
    return (
        <label className={styles.formField}>
            {label}
            <input value={values.join(", ")} onChange={(event) => onChange(splitCsv(event.target.value))} />
        </label>
    );
}

function ModalFooter({ formId, onClose }: { formId: string; onClose: () => void }) {
    return (
        <>
            <button type="button" className={styles.secondaryButton} onClick={onClose}>Cancel</button>
            <button type="submit" form={formId} className={styles.primaryButton}>Save</button>
        </>
    );
}
