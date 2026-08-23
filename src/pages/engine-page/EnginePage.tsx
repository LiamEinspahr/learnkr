import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import Modal from "../../components/modal/Modal";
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
import { EngineStructure } from "../../engine/structure/EngineStructure";
import { EngineRegisterProfile } from "../../engine/structure/engine-register-profile/EngineRegisterProfile";
import { EngineSemanticFrame } from "../../engine/structure/engine-semantic-frame/EngineSemanticFrame";
import { EngineMorpheme } from "../../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import type { EngineNumberSystem } from "../../engine/structure/engine-morpheme/EngineNumberSystem";
import { EnginePattern } from "../../engine/structure/engine-pattern/EnginePattern";
import { EngineAlterationTemplate } from "../../engine/structure/engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "../../engine/structure/engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "../../engine/structure/engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate } from "../../engine/structure/engine-template/EnginePatternTemplate";
import { EngineVariationControl, type EngineVariationMode } from "../../engine/structure/engine-variation-control/EngineVariationControl";
import { EngineSlot } from "../../engine/structure/engine-slot/EngineSlot";
import { engineStructureTestData } from "../../engine/test-data/EngineStructureTestData";
import { engineDefaultImportPayload } from "../../engine/defaults/EngineDefaultImportPayload";
import { auth } from "../../lib/firebase";
import { fetchEngineConfig, saveEngineConfig } from "../../services/engineService";
import styles from "./EnginePage.module.css";

type MainTab = "practice" | "config";
type ConfigTab = "patterns" | "morphemes" | "alterations" | "vocabularies";
type PersistenceStatus = "loading" | "ready" | "saving" | "saved" | "error";
type ConfigListMap = Record<string, string[]>;

type EditorModal =
    | { kind: "pattern"; mode: "add"; pattern: null }
    | { kind: "pattern"; mode: "edit"; pattern: EnginePattern }
    | { kind: "morpheme"; mode: "add"; morpheme: null }
    | { kind: "morpheme"; mode: "edit"; morpheme: EngineMorpheme }
    | { kind: "alteration"; mode: "add"; definition: null }
    | { kind: "alteration"; mode: "edit"; definition: EngineAlterationDefinition }
    | { kind: "semanticFrame"; mode: "add"; semanticFrame: null }
    | { kind: "semanticFrame"; mode: "edit"; semanticFrame: EngineSemanticFrame }
    | { kind: "register"; mode: "add"; registerProfile: null }
    | { kind: "register"; mode: "edit"; registerProfile: EngineRegisterProfile }
    | { kind: "variationControl"; mode: "add"; variationControl: null }
    | { kind: "variationControl"; mode: "edit"; variationControl: EngineVariationControl }
    | null;

type EngineOutputView = {
    id: string;
    korean: string;
    english: string;
    patternId: string;
    isComplete: boolean;
    resolvedSlotMorphemeIds: Record<string, string>;
};

type PatternFormState = {
    id: string;
    constructionType: string;
    koreanTemplate: string;
    englishTemplate: string;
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
    category: string;
    role: string;
    isRequired: boolean;
    allowedTags: string[];
    blockedTags: string[];
    chanceToInclude: string;
    linkedSlotId: string;
    fallbackMorphemeId: string;
    alterationDefinitionIds: string[];
    requiredNumberSystem: EngineNumberSystem | "";
    minNumericValue: string;
    maxNumericValue: string;
    notes: string;
};

type MorphemeFormState = {
    id: string;
    korean: string;
    english: string;
    category: string;
    tags: string[];
    naturalnessTags: string[];
    isEnabled: boolean;
    hasBatchim: boolean;
    formality: EngineMorphemeFormality;
    numberSystem: EngineNumberSystem | "";
    numericValue: string;
    notes: string;
};

type AlterationFormState = {
    id: string;
    label: string;
    korean: string;
    kind: EngineAlterationKind;
    canChangeHostWord: boolean;
    notes: string;
    rules: EngineAlterationRule[];
};

type SemanticFrameFormState = {
    id: string;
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

type RegisterProfileFormState = {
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
    weightBoost: string;
    isEnabled: boolean;
    notes: string;
};

type VariationControlFormState = {
    id: string;
    mode: EngineVariationMode;
    lockedPatternId: string;
    lockedMorphemeIds: string[];
    lockedSemanticFrameId: string;
    lockedRegisterProfileId: string;
    targetSemanticFrameId: string;
    targetRegisterProfileId: string;
    preferredPatternIds: string[];
    blockedPatternIds: string[];
    preferredMorphemeIds: string[];
    blockedMorphemeIds: string[];
    preferredConstructionTypes: string[];
    blockedConstructionTypes: string[];
    isEnabled: boolean;
    notes: string;
};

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
const numberSystemOptions: EngineNumberSystem[] = ["native", "sino"];
const variationModes: EngineVariationMode[] = [
    "newEverything",
    "samePatternNewMorphemes",
    "sameMorphemesNewPattern",
    "sameMeaningDifferentRegister",
    "samePatternDifferentConstruction",
    "toggleNegative",
    "changeTense",
    "changeFormality",
    "changeSemanticFrame",
    "minimalPair",
];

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

function mergeMorphemesById(
    currentMorphemes: EngineMorpheme[],
    incomingMorphemes: EngineMorpheme[]
) {
    const morphemesById = new Map<string, EngineMorpheme>();

    for (const morpheme of currentMorphemes) {
        morphemesById.set(morpheme.getId(), morpheme);
    }

    for (const morpheme of incomingMorphemes) {
        morphemesById.set(morpheme.getId(), morpheme);
    }

    return [...morphemesById.values()];
}

function mergeAlterationDefinitionsById(
    currentDefinitions: EngineAlterationDefinition[],
    incomingDefinitions: EngineAlterationDefinition[]
) {
    const definitionsById = new Map<string, EngineAlterationDefinition>();

    for (const definition of currentDefinitions) {
        definitionsById.set(definition.id, definition);
    }

    for (const definition of incomingDefinitions) {
        definitionsById.set(definition.id, definition);
    }

    return [...definitionsById.values()];
}

function mergeConfigLists(
    currentLists: ConfigListMap,
    incomingLists: ConfigListMap
) {
    const mergedLists: ConfigListMap = { ...currentLists };

    for (const [listName, values] of Object.entries(incomingLists)) {
        mergedLists[listName] = uniqueSorted([
            ...(mergedLists[listName] ?? []),
            ...values,
        ]);
    }

    return mergedLists;
}

function getInitialConfigLists(
    patterns: EnginePattern[],
    morphemes: EngineMorpheme[],
    alterationDefinitions: EngineAlterationDefinition[]
): ConfigListMap {
    const constructionTypes = new Set<string>();
    const slotRoles = new Set<string>();
    const morphemeCategories = new Set<string>();
    const tags = new Set<string>();

    for (const morpheme of morphemes) {
        morphemeCategories.add(morpheme.getCategory());
        morpheme.getTags().forEach((tag) => tags.add(tag));
    }

    for (const pattern of patterns) {
        constructionTypes.add(pattern.getConstructionType());
        pattern.getTags().forEach((tag) => tags.add(tag));

        for (const slot of pattern.getSlots()) {
            slotRoles.add(slot.getRole());
            morphemeCategories.add(slot.getCategory());
            slot.getAllowedTags().forEach((tag) => tags.add(tag));
            slot.getBlockedTags().forEach((tag) => tags.add(tag));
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
        tags: [...tags].sort(),
    };
}

function createSlotForm(index: number): SlotFormState {
    return {
        formId: `slot-${Date.now()}-${index}`,
        id: "",
        category: "",
        role: "",
        isRequired: true,
        allowedTags: [],
        blockedTags: [],
        chanceToInclude: "1",
        linkedSlotId: "",
        fallbackMorphemeId: "",
        alterationDefinitionIds: [],
        requiredNumberSystem: "",
        minNumericValue: "",
        maxNumericValue: "",
        notes: "",
    };
}

function slotToForm(slot: EngineSlot, index: number): SlotFormState {
    return {
        formId: `${slot.getId()}-${index}`,
        id: slot.getId(),
        category: slot.getCategory(),
        role: slot.getRole(),
        isRequired: slot.getIsRequired(),
        allowedTags: slot.getAllowedTags(),
        blockedTags: slot.getBlockedTags(),
        chanceToInclude: String(slot.getChanceToInclude()),
        linkedSlotId: slot.getLinkedSlotId() ?? "",
        fallbackMorphemeId: slot.getFallbackMorphemeId() ?? "",
        alterationDefinitionIds: slot.getAlterationDefinitionIds(),
        requiredNumberSystem: slot.getRequiredNumberSystem() ?? "",
        minNumericValue: slot.getMinNumericValue() === null ? "" : String(slot.getMinNumericValue()),
        maxNumericValue: slot.getMaxNumericValue() === null ? "" : String(slot.getMaxNumericValue()),
        notes: slot.getNotes(),
    };
}

function slotFromForm(slot: SlotFormState) {
    return new EngineSlot(
        slot.id.trim(),
        slot.category.trim(),
        slot.role.trim(),
        slot.isRequired,
        slot.allowedTags,
        slot.blockedTags,
        Number(slot.chanceToInclude) || 1,
        slot.linkedSlotId.trim() || null,
        slot.fallbackMorphemeId.trim() || null,
        slot.notes.trim(),
        slot.alterationDefinitionIds,
        slot.requiredNumberSystem || null,
        parseOptionalNumber(slot.minNumericValue),
        parseOptionalNumber(slot.maxNumericValue)
    );
}

function patternTemplateSlotToForm(slot: ReturnType<EnginePatternTemplate["getTemplateSlots"]>[number], index: number): SlotFormState {
    return {
        formId: `${slot.id || "template-slot"}-${Date.now()}-${index}`,
        id: slot.id,
        category: slot.category,
        role: slot.role,
        isRequired: slot.isRequired,
        allowedTags: slot.allowedTags,
        blockedTags: slot.blockedTags,
        chanceToInclude: String(slot.chanceToInclude),
        linkedSlotId: slot.linkedSlotId ?? "",
        fallbackMorphemeId: slot.fallbackMorphemeId ?? "",
        alterationDefinitionIds: slot.alterationDefinitionIds,
        requiredNumberSystem: slot.requiredNumberSystem ?? "",
        minNumericValue: slot.minNumericValue === null || slot.minNumericValue === undefined ? "" : String(slot.minNumericValue),
        maxNumericValue: slot.maxNumericValue === null || slot.maxNumericValue === undefined ? "" : String(slot.maxNumericValue),
        notes: slot.notes,
    };
}

function patternTemplateSlotFromForm(slot: SlotFormState) {
    return {
        id: slot.id.trim(),
        category: slot.category.trim(),
        role: slot.role.trim(),
        isRequired: slot.isRequired,
        allowedTags: slot.allowedTags,
        blockedTags: slot.blockedTags,
        chanceToInclude: Number(slot.chanceToInclude) || 1,
        linkedSlotId: slot.linkedSlotId.trim() || null,
        fallbackMorphemeId: slot.fallbackMorphemeId.trim() || null,
        alterationDefinitionIds: slot.alterationDefinitionIds,
        requiredNumberSystem: slot.requiredNumberSystem || null,
        minNumericValue: parseOptionalNumber(slot.minNumericValue),
        maxNumericValue: parseOptionalNumber(slot.maxNumericValue),
        notes: slot.notes.trim(),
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

function createRule(index: number): EngineAlterationRule {
    return {
        id: `rule-${index + 1}`,
        priority: index + 1,
        conditions: [],
        operations: [],
        notes: "",
    };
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

export default function EnginePage() {
    const [mainTab, setMainTab] = useState<MainTab>("practice");
    const [configTab, setConfigTab] = useState<ConfigTab>("patterns");
    const [selectedPatternId, setSelectedPatternId] = useState("random");
    const [selectedVariationControlId, setSelectedVariationControlId] = useState("");
    const [outputs, setOutputs] = useState<EngineOutputView[]>([]);
    const [configSearch, setConfigSearch] = useState("");
    const [collapsedItems, setCollapsedItems] = useState<Record<string, boolean>>({});
    const [editorModal, setEditorModal] = useState<EditorModal>(null);
    const [patterns, setPatterns] = useState(() => [...engineStructureTestData.getPatterns()]);
    const [morphemes, setMorphemes] = useState(() => [...engineStructureTestData.getMorphemes()]);
    const [alterationDefinitions, setAlterationDefinitions] = useState(() => [...defaultEngineAlterationDefinitions]);
    const [semanticFrames, setSemanticFrames] = useState(() => [...engineStructureTestData.getSemanticFrames()]);
    const [registerProfiles, setRegisterProfiles] = useState(() => [...engineStructureTestData.getRegisterProfiles()]);
    const [naturalnessTags, setNaturalnessTags] = useState(() => [...engineStructureTestData.getNaturalnessTags()]);
    const [variationControls, setVariationControls] = useState(() => [...engineStructureTestData.getVariationControls()]);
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
                    setSemanticFrames(savedConfig.semanticFrames.length > 0
                        ? savedConfig.semanticFrames
                        : [...engineStructureTestData.getSemanticFrames()]
                    );
                    setRegisterProfiles(savedConfig.registerProfiles.length > 0
                        ? savedConfig.registerProfiles
                        : [...engineStructureTestData.getRegisterProfiles()]
                    );
                    setNaturalnessTags(savedConfig.naturalnessTags.length > 0
                        ? savedConfig.naturalnessTags
                        : [...engineStructureTestData.getNaturalnessTags()]
                    );
                    setVariationControls(savedConfig.variationControls.length > 0
                        ? savedConfig.variationControls
                        : [...engineStructureTestData.getVariationControls()]
                    );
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
                    setConfigLists(savedConfig.configLists);
                }

                hasLoadedEngineConfig.current = true;
                setPersistenceError("");

                if (savedConfig === null) {
                    setPersistenceStatus("saving");
                    await saveEngineConfig(user.uid, {
                        patterns,
                        morphemes,
                        alterationDefinitions,
                        semanticFrames,
                        registerProfiles,
                        naturalnessTags,
                        variationControls,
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

    useEffect(() => {
        if (!hasLoadedEngineConfig.current) return;

        const user = auth.currentUser;
        if (!user) return;

        setPersistenceStatus("saving");

        const saveTimeout = window.setTimeout(() => {
            saveEngineConfig(user.uid, {
                patterns,
                morphemes,
                alterationDefinitions,
                semanticFrames,
                registerProfiles,
                naturalnessTags,
                variationControls,
                morphemeTemplates,
                patternTemplates,
                alterationTemplates,
                constructionTemplates,
                configLists,
            })
                .then(() => {
                    setPersistenceStatus("saved");
                    setPersistenceError("");
                })
                .catch((error) => {
                    console.error("Failed to save Engine config:", error);
                    setPersistenceStatus("error");
                    setPersistenceError("Failed to save Engine config to Firebase.");
                });
        }, 600);

        return () => window.clearTimeout(saveTimeout);
    }, [alterationDefinitions, alterationTemplates, configLists, constructionTemplates, morphemeTemplates, morphemes, naturalnessTags, patternTemplates, patterns, registerProfiles, semanticFrames, variationControls]);

    const activeStructure = useMemo(() => new EngineStructure(
        "editableEngineStructure",
        morphemes,
        patterns,
        true,
        "Editable engine structure for local Engine page configuration.",
        semanticFrames,
        registerProfiles,
        naturalnessTags,
        variationControls,
        morphemeTemplates,
        patternTemplates,
        alterationTemplates,
        constructionTemplates
    ), [alterationTemplates, constructionTemplates, morphemeTemplates, morphemes, naturalnessTags, patternTemplates, patterns, registerProfiles, semanticFrames, variationControls]);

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

    const filteredSemanticFrames = useMemo(() => {
        if (normalizedConfigSearch === "") return semanticFrames;

        return semanticFrames.filter((frame) =>
            frame.getId().toLowerCase().includes(normalizedConfigSearch) ||
            frame.getPreferredTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch)) ||
            frame.getPreferredPatternTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch))
        );
    }, [normalizedConfigSearch, semanticFrames]);

    const filteredRegisterProfiles = useMemo(() => {
        if (normalizedConfigSearch === "") return registerProfiles;

        return registerProfiles.filter((profile) =>
            profile.getId().toLowerCase().includes(normalizedConfigSearch) ||
            profile.getPreferredTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch)) ||
            profile.getPreferredNaturalnessTags().some((tag) => tag.toLowerCase().includes(normalizedConfigSearch))
        );
    }, [normalizedConfigSearch, registerProfiles]);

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

    function handleGenerate() {
        const activeVariationControl = selectedPracticeVariationControl?.getIsEnabled()
            ? selectedPracticeVariationControl
            : null;
        const structureForGeneration = activeVariationControl === null
            ? activeStructure
            : new EngineStructure(
                activeStructure.getId(),
                activeStructure.getMorphemes().filter((morpheme) =>
                    !activeVariationControl.getBlockedMorphemeIds().includes(morpheme.getId())
                ),
                activeStructure.getPatterns().filter((pattern) => {
                    const lockedPatternId = activeVariationControl.getLockedPatternId();

                    if (lockedPatternId !== null) {
                        return pattern.getId() === lockedPatternId;
                    }

                    if (activeVariationControl.getBlockedPatternIds().includes(pattern.getId())) {
                        return false;
                    }

                    if (activeVariationControl.getBlockedConstructionTypes().includes(pattern.getConstructionType())) {
                        return false;
                    }

                    if (
                        activeVariationControl.getPreferredPatternIds().length > 0 &&
                        !activeVariationControl.getPreferredPatternIds().includes(pattern.getId())
                    ) {
                        return false;
                    }

                    if (
                        activeVariationControl.getPreferredConstructionTypes().length > 0 &&
                        !activeVariationControl.getPreferredConstructionTypes().includes(pattern.getConstructionType())
                    ) {
                        return false;
                    }

                    return true;
                }),
                activeStructure.getIsEnabled(),
                activeStructure.getNotes(),
                activeStructure.getSemanticFrames(),
                activeStructure.getRegisterProfiles(),
                activeStructure.getNaturalnessTags(),
                activeStructure.getVariationControls(),
                activeStructure.getMorphemeTemplates(),
                activeStructure.getPatternTemplates(),
                activeStructure.getAlterationTemplates(),
                activeStructure.getConstructionTemplates()
            );
        const patternIdForGeneration = activeVariationControl?.getLockedPatternId() ?? selectedPatternId;
        const output = patternIdForGeneration === "random"
            ? generator.generateFromStructure(structureForGeneration, alterationDefinitions)
            : generator.generateFromPatternId(structureForGeneration, patternIdForGeneration, alterationDefinitions);

        if (output === null) return;

        setOutputs((currentOutputs) => [
            {
                id: output.getId(),
                korean: output.getKorean(),
                english: output.getEnglish(),
                patternId: output.getPatternId(),
                isComplete: output.getIsComplete(),
                resolvedSlotMorphemeIds: output.getResolvedSlotMorphemeIds(),
            },
            ...currentOutputs,
        ].slice(0, 12));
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

    function upsertSemanticFrame(semanticFrame: EngineSemanticFrame, originalId?: string) {
        setSemanticFrames((currentFrames) => {
            if (originalId === undefined) {
                return [semanticFrame, ...currentFrames];
            }

            return currentFrames.map((item) =>
                item.getId() === originalId ? semanticFrame : item
            );
        });
        setEditorModal(null);
    }

    function upsertRegisterProfile(registerProfile: EngineRegisterProfile, originalId?: string) {
        setRegisterProfiles((currentProfiles) => {
            if (originalId === undefined) {
                return [registerProfile, ...currentProfiles];
            }

            return currentProfiles.map((item) =>
                item.getId() === originalId ? registerProfile : item
            );
        });
        setEditorModal(null);
    }

    function upsertVariationControl(variationControl: EngineVariationControl, originalId?: string) {
        setVariationControls((currentControls) => {
            if (originalId === undefined) {
                return [variationControl, ...currentControls];
            }

            return currentControls.map((item) =>
                item.getId() === originalId ? variationControl : item
            );
        });
        setEditorModal(null);
    }

    function updatePracticeVariationControl(updates: Partial<VariationControlFormState>) {
        setVariationControls((currentControls) => currentControls.map((control) => {
            if (control.getId() !== selectedVariationControlId) {
                return control;
            }

            return new EngineVariationControl(
                control.getId(),
                updates.mode ?? control.getMode(),
                updates.lockedPatternId !== undefined ? updates.lockedPatternId.trim() || null : control.getLockedPatternId(),
                updates.lockedMorphemeIds ?? control.getLockedMorphemeIds(),
                updates.lockedSemanticFrameId !== undefined ? updates.lockedSemanticFrameId.trim() || null : control.getLockedSemanticFrameId(),
                updates.lockedRegisterProfileId !== undefined ? updates.lockedRegisterProfileId.trim() || null : control.getLockedRegisterProfileId(),
                updates.targetSemanticFrameId !== undefined ? updates.targetSemanticFrameId.trim() || null : control.getTargetSemanticFrameId(),
                updates.targetRegisterProfileId !== undefined ? updates.targetRegisterProfileId.trim() || null : control.getTargetRegisterProfileId(),
                updates.preferredPatternIds ?? control.getPreferredPatternIds(),
                updates.blockedPatternIds ?? control.getBlockedPatternIds(),
                updates.preferredMorphemeIds ?? control.getPreferredMorphemeIds(),
                updates.blockedMorphemeIds ?? control.getBlockedMorphemeIds(),
                updates.preferredConstructionTypes ?? control.getPreferredConstructionTypes(),
                updates.blockedConstructionTypes ?? control.getBlockedConstructionTypes(),
                updates.isEnabled ?? control.getIsEnabled(),
                updates.notes ?? control.getNotes()
            );
        }));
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

    function handleImportDefaultEnginePayload() {
        setMorphemes((currentMorphemes) =>
            mergeMorphemesById(currentMorphemes, engineDefaultImportPayload.morphemes)
        );
        setAlterationDefinitions((currentDefinitions) =>
            mergeAlterationDefinitionsById(currentDefinitions, engineDefaultImportPayload.alterationDefinitions)
        );
        setConfigLists((currentLists) =>
            mergeConfigLists(currentLists, engineDefaultImportPayload.configLists)
        );
    }

    const selectedPracticeVariationControl = variationControls.find((control) =>
        control.getId() === selectedVariationControlId
    ) ?? null;
    const latestOutput = outputs[0] ?? null;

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
                            <button type="button" className={styles.secondaryButton} onClick={() => setEditorModal({ kind: "variationControl", mode: "add", variationControl: null })}>
                                Add Control
                            </button>
                        </div>
                        <div className={styles.variationControlGrid}>
                            <label className={styles.formField}>
                                Active Control
                                <select value={selectedVariationControlId} onChange={(event) => setSelectedVariationControlId(event.target.value)}>
                                    <option value="">No variation control</option>
                                    {variationControls.map((control) => (
                                        <option key={control.getId()} value={control.getId()}>
                                            {control.getId()} · {control.getMode()}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {selectedPracticeVariationControl ? (
                                <>
                                    <label className={styles.formField}>
                                        Mode
                                        <select value={selectedPracticeVariationControl.getMode()} onChange={(event) => updatePracticeVariationControl({ mode: event.target.value as EngineVariationMode })}>
                                            {variationModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
                                        </select>
                                    </label>
                                    <SelectField
                                        label="Locked Pattern"
                                        name="lockedPatternId"
                                        value={selectedPracticeVariationControl.getLockedPatternId() ?? ""}
                                        options={patterns.map((pattern) => pattern.getId())}
                                        onChange={(event) => updatePracticeVariationControl({ lockedPatternId: event.target.value })}
                                        allowEmpty
                                    />
                                    <SelectField
                                        label="Target Register"
                                        name="targetRegisterProfileId"
                                        value={selectedPracticeVariationControl.getTargetRegisterProfileId() ?? ""}
                                        options={registerProfiles.map((profile) => profile.getId())}
                                        onChange={(event) => updatePracticeVariationControl({ targetRegisterProfileId: event.target.value })}
                                        allowEmpty
                                    />
                                    <SelectField
                                        label="Target Semantic Frame"
                                        name="targetSemanticFrameId"
                                        value={selectedPracticeVariationControl.getTargetSemanticFrameId() ?? ""}
                                        options={semanticFrames.map((frame) => frame.getId())}
                                        onChange={(event) => updatePracticeVariationControl({ targetSemanticFrameId: event.target.value })}
                                        allowEmpty
                                    />
                                    <label className={styles.checkboxLabel}>
                                        <input type="checkbox" checked={selectedPracticeVariationControl.getIsEnabled()} onChange={(event) => updatePracticeVariationControl({ isEnabled: event.target.checked })} />
                                        <span>Use this control</span>
                                    </label>
                                    <button type="button" className={styles.secondaryButton} onClick={() => setEditorModal({ kind: "variationControl", mode: "edit", variationControl: selectedPracticeVariationControl })}>
                                        Edit Full Control
                                    </button>
                                </>
                            ) : (
                                <p className={styles.emptyText}>Pick a variation control when you want generation to follow a stored variation profile.</p>
                            )}
                        </div>
                        {selectedPracticeVariationControl ? (
                            <div className={styles.twoColumnForm}>
                                <TagPicker
                                    label="Preferred Morphemes"
                                    selectedTags={selectedPracticeVariationControl.getPreferredMorphemeIds()}
                                    availableTags={morphemes.map((morpheme) => morpheme.getId())}
                                    onChange={(preferredMorphemeIds) => updatePracticeVariationControl({ preferredMorphemeIds })}
                                />
                                <TagPicker
                                    label="Preferred Patterns"
                                    selectedTags={selectedPracticeVariationControl.getPreferredPatternIds()}
                                    availableTags={patterns.map((pattern) => pattern.getId())}
                                    onChange={(preferredPatternIds) => updatePracticeVariationControl({ preferredPatternIds })}
                                />
                            </div>
                        ) : null}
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
                                <p className={styles.koreanOutput}>{latestOutput.korean}</p>
                                <p className={styles.englishOutput}>{latestOutput.english}</p>
                                <div className={styles.resolvedGrid}>
                                    {Object.entries(latestOutput.resolvedSlotMorphemeIds).map(([slotId, morphemeId]) => (
                                        <span key={slotId}>{slotId}: {morphemeId}</span>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <p className={styles.emptyText}>Generate a sentence to inspect the resolved output.</p>
                        )}
                    </section>

                    <section className={styles.historyList}>
                        <h2>Recent Outputs</h2>
                        {outputs.length === 0 ? (
                            <p className={styles.emptyText}>No outputs yet.</p>
                        ) : (
                            outputs.map((output) => (
                                <article key={output.id} className={styles.outputRow}>
                                    <span>{output.korean}</span>
                                    <small>{output.patternId}</small>
                                </article>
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
                        ] as const).map(([id, label]) => (
                            <button key={id} type="button" className={configTab === id ? styles.activeConfigTab : styles.configTab} onClick={() => setConfigTab(id)}>
                                {label}
                            </button>
                        ))}
                    </nav>

                    <div className={styles.defaultImportBar}>
                        <div>
                            <strong>Offline Defaults</strong>
                            <span>Merge common conjugations, quotatives, particles, and degree adverbs into this Firebase config.</span>
                        </div>
                        <button type="button" className={styles.primaryButton} onClick={handleImportDefaultEnginePayload}>
                            Import Defaults
                        </button>
                    </div>

                    <div className={styles.configSearch}>
                        <label htmlFor="engine-config-search">Search {configTab === "vocabularies" ? "Config Lists" : configTab}</label>
                        <input id="engine-config-search" type="text" value={configSearch} placeholder="Filter this config view..." onChange={(event) => setConfigSearch(event.target.value)} />
                    </div>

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
                                <VocabularyObjectBlock
                                    title="semanticFrames"
                                    count={filteredSemanticFrames.length}
                                    isCollapsed={isCollapsed("vocabulary:semanticFrames")}
                                    onToggle={() => toggleCollapsed("vocabulary:semanticFrames")}
                                    onAdd={() => setEditorModal({ kind: "semanticFrame", mode: "add", semanticFrame: null })}
                                >
                                    {filteredSemanticFrames.map((frame) => (
                                        <div key={frame.getId()} className={styles.valueItem}>
                                            <span className={styles.chip}>{frame.getId()}</span>
                                            <span className={styles.valueMeta}>{frame.getIsEnabled() ? "enabled" : "disabled"} · boost {frame.getWeightBoost()}</span>
                                            <div className={styles.valueActions}>
                                                <button type="button" className={styles.secondaryButton} onClick={() => setEditorModal({ kind: "semanticFrame", mode: "edit", semanticFrame: frame })}>Edit</button>
                                                <button type="button" className={styles.dangerButton} onClick={() => setSemanticFrames((currentFrames) => currentFrames.filter((item) => item.getId() !== frame.getId()))}>Delete</button>
                                            </div>
                                        </div>
                                    ))}
                                </VocabularyObjectBlock>
                                <VocabularyObjectBlock
                                    title="registerProfiles"
                                    count={filteredRegisterProfiles.length}
                                    isCollapsed={isCollapsed("vocabulary:registerProfiles")}
                                    onToggle={() => toggleCollapsed("vocabulary:registerProfiles")}
                                    onAdd={() => setEditorModal({ kind: "register", mode: "add", registerProfile: null })}
                                >
                                    {filteredRegisterProfiles.map((profile) => (
                                        <div key={profile.getId()} className={styles.valueItem}>
                                            <span className={styles.chip}>{profile.getId()}</span>
                                            <span className={styles.valueMeta}>{profile.getIsEnabled() ? "enabled" : "disabled"} · boost {profile.getWeightBoost()}</span>
                                            <div className={styles.valueActions}>
                                                <button type="button" className={styles.secondaryButton} onClick={() => setEditorModal({ kind: "register", mode: "edit", registerProfile: profile })}>Edit</button>
                                                <button type="button" className={styles.dangerButton} onClick={() => setRegisterProfiles((currentProfiles) => currentProfiles.filter((item) => item.getId() !== profile.getId()))}>Delete</button>
                                            </div>
                                        </div>
                                    ))}
                                </VocabularyObjectBlock>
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
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertAlterationDefinition}
                    onSaveTemplate={upsertAlterationTemplate}
                />
            )}

            {editorModal?.kind === "semanticFrame" && (
                <SemanticFrameEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertSemanticFrame}
                />
            )}

            {editorModal?.kind === "register" && (
                <RegisterProfileEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    naturalnessTags={naturalnessTags}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertRegisterProfile}
                />
            )}

            {editorModal?.kind === "variationControl" && (
                <VariationControlEditorModal
                    modal={editorModal}
                    patterns={patterns}
                    morphemes={morphemes}
                    semanticFrames={semanticFrames}
                    registerProfiles={registerProfiles}
                    configLists={configLists}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertVariationControl}
                />
            )}

        </main>
    );
}

function Metric({ label, value }: { label: string; value: number }) {
    return (
        <div className={styles.metric}>
            <strong>{value}</strong>
            <span>{label}</span>
        </div>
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

function CardActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
    return (
        <div className={styles.cardActions}>
            <button type="button" className={styles.secondaryButton} onClick={onEdit}>Edit</button>
            <button type="button" className={styles.dangerButton} onClick={onDelete}>Delete</button>
        </div>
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
                                            <button type="button" className={styles.dangerButton} onClick={() => onDeleteValue(value)}>Delete</button>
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

function SemanticFrameEditorModal({
    modal,
    configLists,
    onClose,
    onSubmit,
}: {
    modal: Extract<EditorModal, { kind: "semanticFrame" }>;
    configLists: ConfigListMap;
    onClose: () => void;
    onSubmit: (semanticFrame: EngineSemanticFrame, originalId?: string) => void;
}) {
    const originalId = modal.semanticFrame?.getId();
    const [form, setForm] = useState<SemanticFrameFormState>(() => ({
        id: modal.semanticFrame?.getId() ?? "",
        preferredTags: modal.semanticFrame?.getPreferredTags() ?? [],
        blockedTags: modal.semanticFrame?.getBlockedTags() ?? [],
        preferredCategories: modal.semanticFrame?.getPreferredCategories() ?? [],
        blockedCategories: modal.semanticFrame?.getBlockedCategories() ?? [],
        preferredPatternTags: modal.semanticFrame?.getPreferredPatternTags() ?? [],
        blockedPatternTags: modal.semanticFrame?.getBlockedPatternTags() ?? [],
        preferredConstructionTypes: modal.semanticFrame?.getPreferredConstructionTypes() ?? [],
        blockedConstructionTypes: modal.semanticFrame?.getBlockedConstructionTypes() ?? [],
        weightBoost: String(modal.semanticFrame?.getWeightBoost() ?? 1),
        isEnabled: modal.semanticFrame?.getIsEnabled() ?? true,
        notes: modal.semanticFrame?.getNotes() ?? "",
    }));

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit(
            new EngineSemanticFrame(
                form.id.trim(),
                form.preferredTags,
                form.blockedTags,
                form.preferredCategories,
                form.blockedCategories,
                form.preferredPatternTags,
                form.blockedPatternTags,
                form.preferredConstructionTypes,
                form.blockedConstructionTypes,
                Number(form.weightBoost) || 1,
                form.isEnabled,
                form.notes.trim()
            ),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Semantic Frame" : "Edit Semantic Frame"} footer={<ModalFooter formId="engine-semantic-frame-form" onClose={onClose} />}>
            <form id="engine-semantic-frame-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <label className={styles.formField}>
                        Weight Boost
                        <input name="weightBoost" type="number" min="0" step="0.05" value={form.weightBoost} onChange={handleChange} />
                    </label>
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

function RegisterProfileEditorModal({
    modal,
    configLists,
    naturalnessTags,
    onClose,
    onSubmit,
}: {
    modal: Extract<EditorModal, { kind: "register" }>;
    configLists: ConfigListMap;
    naturalnessTags: string[];
    onClose: () => void;
    onSubmit: (registerProfile: EngineRegisterProfile, originalId?: string) => void;
}) {
    const originalId = modal.registerProfile?.getId();
    const [form, setForm] = useState<RegisterProfileFormState>(() => ({
        id: modal.registerProfile?.getId() ?? "",
        preferredFormalities: modal.registerProfile?.getPreferredFormalities() ?? [],
        blockedFormalities: modal.registerProfile?.getBlockedFormalities() ?? [],
        preferredNaturalnessTags: modal.registerProfile?.getPreferredNaturalnessTags() ?? [],
        blockedNaturalnessTags: modal.registerProfile?.getBlockedNaturalnessTags() ?? [],
        preferredTags: modal.registerProfile?.getPreferredTags() ?? [],
        blockedTags: modal.registerProfile?.getBlockedTags() ?? [],
        preferredCategories: modal.registerProfile?.getPreferredCategories() ?? [],
        blockedCategories: modal.registerProfile?.getBlockedCategories() ?? [],
        preferredPatternTags: modal.registerProfile?.getPreferredPatternTags() ?? [],
        blockedPatternTags: modal.registerProfile?.getBlockedPatternTags() ?? [],
        preferredConstructionTypes: modal.registerProfile?.getPreferredConstructionTypes() ?? [],
        blockedConstructionTypes: modal.registerProfile?.getBlockedConstructionTypes() ?? [],
        weightBoost: String(modal.registerProfile?.getWeightBoost() ?? 1),
        isEnabled: modal.registerProfile?.getIsEnabled() ?? true,
        notes: modal.registerProfile?.getNotes() ?? "",
    }));

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onSubmit(
            new EngineRegisterProfile(
                form.id.trim(),
                form.preferredFormalities,
                form.blockedFormalities,
                form.preferredNaturalnessTags,
                form.blockedNaturalnessTags,
                form.preferredTags,
                form.blockedTags,
                form.preferredCategories,
                form.blockedCategories,
                form.preferredPatternTags,
                form.blockedPatternTags,
                form.preferredConstructionTypes,
                form.blockedConstructionTypes,
                Number(form.weightBoost) || 1,
                form.isEnabled,
                form.notes.trim()
            ),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Register" : "Edit Register"} footer={<ModalFooter formId="engine-register-form" onClose={onClose} />}>
            <form id="engine-register-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <label className={styles.formField}>
                        Weight Boost
                        <input name="weightBoost" type="number" min="0" step="0.05" value={form.weightBoost} onChange={handleChange} />
                    </label>
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Preferred Formalities" selectedTags={form.preferredFormalities} availableTags={formalityOptions} onChange={(preferredFormalities) => setForm((currentForm) => ({ ...currentForm, preferredFormalities: preferredFormalities as EngineMorphemeFormality[] }))} />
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

function VariationControlEditorModal({
    modal,
    patterns,
    morphemes,
    semanticFrames,
    registerProfiles,
    configLists,
    onClose,
    onSubmit,
}: {
    modal: Extract<EditorModal, { kind: "variationControl" }>;
    patterns: EnginePattern[];
    morphemes: EngineMorpheme[];
    semanticFrames: EngineSemanticFrame[];
    registerProfiles: EngineRegisterProfile[];
    configLists: ConfigListMap;
    onClose: () => void;
    onSubmit: (variationControl: EngineVariationControl, originalId?: string) => void;
}) {
    const originalId = modal.variationControl?.getId();
    const patternIds = patterns.map((pattern) => pattern.getId());
    const morphemeIds = morphemes.map((morpheme) => morpheme.getId());
    const semanticFrameIds = semanticFrames.map((frame) => frame.getId());
    const registerProfileIds = registerProfiles.map((profile) => profile.getId());
    const [form, setForm] = useState<VariationControlFormState>(() => ({
        id: modal.variationControl?.getId() ?? "",
        mode: modal.variationControl?.getMode() ?? "newEverything",
        lockedPatternId: modal.variationControl?.getLockedPatternId() ?? "",
        lockedMorphemeIds: modal.variationControl?.getLockedMorphemeIds() ?? [],
        lockedSemanticFrameId: modal.variationControl?.getLockedSemanticFrameId() ?? "",
        lockedRegisterProfileId: modal.variationControl?.getLockedRegisterProfileId() ?? "",
        targetSemanticFrameId: modal.variationControl?.getTargetSemanticFrameId() ?? "",
        targetRegisterProfileId: modal.variationControl?.getTargetRegisterProfileId() ?? "",
        preferredPatternIds: modal.variationControl?.getPreferredPatternIds() ?? [],
        blockedPatternIds: modal.variationControl?.getBlockedPatternIds() ?? [],
        preferredMorphemeIds: modal.variationControl?.getPreferredMorphemeIds() ?? [],
        blockedMorphemeIds: modal.variationControl?.getBlockedMorphemeIds() ?? [],
        preferredConstructionTypes: modal.variationControl?.getPreferredConstructionTypes() ?? [],
        blockedConstructionTypes: modal.variationControl?.getBlockedConstructionTypes() ?? [],
        isEnabled: modal.variationControl?.getIsEnabled() ?? true,
        notes: modal.variationControl?.getNotes() ?? "",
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
            new EngineVariationControl(
                form.id.trim(),
                form.mode,
                form.lockedPatternId.trim() || null,
                form.lockedMorphemeIds,
                form.lockedSemanticFrameId.trim() || null,
                form.lockedRegisterProfileId.trim() || null,
                form.targetSemanticFrameId.trim() || null,
                form.targetRegisterProfileId.trim() || null,
                form.preferredPatternIds,
                form.blockedPatternIds,
                form.preferredMorphemeIds,
                form.blockedMorphemeIds,
                form.preferredConstructionTypes,
                form.blockedConstructionTypes,
                form.isEnabled,
                form.notes.trim()
            ),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Variation Control" : "Edit Variation Control"} footer={<ModalFooter formId="engine-variation-control-form" onClose={onClose} />}>
            <form id="engine-variation-control-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <label className={styles.formField}>
                        Mode
                        <select name="mode" value={form.mode} onChange={handleChange}>
                            {variationModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
                        </select>
                    </label>
                </div>
                <div className={styles.twoColumnForm}>
                    <SelectField label="Locked Pattern" name="lockedPatternId" value={form.lockedPatternId} options={patternIds} onChange={handleChange} allowEmpty />
                    <SelectField label="Locked Semantic Frame" name="lockedSemanticFrameId" value={form.lockedSemanticFrameId} options={semanticFrameIds} onChange={handleChange} allowEmpty />
                </div>
                <div className={styles.twoColumnForm}>
                    <SelectField label="Locked Register" name="lockedRegisterProfileId" value={form.lockedRegisterProfileId} options={registerProfileIds} onChange={handleChange} allowEmpty />
                    <SelectField label="Target Semantic Frame" name="targetSemanticFrameId" value={form.targetSemanticFrameId} options={semanticFrameIds} onChange={handleChange} allowEmpty />
                </div>
                <SelectField label="Target Register" name="targetRegisterProfileId" value={form.targetRegisterProfileId} options={registerProfileIds} onChange={handleChange} allowEmpty />
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Locked Morphemes" selectedTags={form.lockedMorphemeIds} availableTags={morphemeIds} onChange={(lockedMorphemeIds) => setForm((currentForm) => ({ ...currentForm, lockedMorphemeIds }))} />
                    <TagPicker label="Preferred Morphemes" selectedTags={form.preferredMorphemeIds} availableTags={morphemeIds} onChange={(preferredMorphemeIds) => setForm((currentForm) => ({ ...currentForm, preferredMorphemeIds }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Blocked Morphemes" selectedTags={form.blockedMorphemeIds} availableTags={morphemeIds} onChange={(blockedMorphemeIds) => setForm((currentForm) => ({ ...currentForm, blockedMorphemeIds }))} />
                    <TagPicker label="Preferred Patterns" selectedTags={form.preferredPatternIds} availableTags={patternIds} onChange={(preferredPatternIds) => setForm((currentForm) => ({ ...currentForm, preferredPatternIds }))} />
                </div>
                <div className={styles.twoColumnForm}>
                    <TagPicker label="Blocked Patterns" selectedTags={form.blockedPatternIds} availableTags={patternIds} onChange={(blockedPatternIds) => setForm((currentForm) => ({ ...currentForm, blockedPatternIds }))} />
                    <TagPicker label="Preferred Construction Types" selectedTags={form.preferredConstructionTypes} availableTags={configLists.constructionTypes ?? []} onChange={(preferredConstructionTypes) => setForm((currentForm) => ({ ...currentForm, preferredConstructionTypes }))} />
                </div>
                <TagPicker label="Blocked Construction Types" selectedTags={form.blockedConstructionTypes} availableTags={configLists.constructionTypes ?? []} onChange={(blockedConstructionTypes) => setForm((currentForm) => ({ ...currentForm, blockedConstructionTypes }))} />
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
    const [form, setForm] = useState<PatternFormState>(() => ({
        id: modal.pattern?.getId() ?? "",
        constructionType: modal.pattern?.getConstructionType() ?? "",
        koreanTemplate: modal.pattern?.getKoreanTemplate() ?? "",
        englishTemplate: modal.pattern?.getEnglishTemplate() ?? "",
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

    function removeSlot(formId: string) {
        setForm((currentForm) => ({
            ...currentForm,
            slots: currentForm.slots.filter((slot) => slot.formId !== formId),
        }));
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
            tags: patternTemplate.getDefaultTags(),
            notes: patternTemplate.getNotes(),
            slots: patternTemplate.getTemplateSlots().map(patternTemplateSlotToForm),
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
                form.slots.map(patternTemplateSlotFromForm).filter((slot) => slot.id !== ""),
                uniqueSorted(form.slots.flatMap((slot) => slot.alterationDefinitionIds)),
                form.tags,
                [],
                [],
                [],
                true,
                form.notes.trim()
            ),
            constructionTemplate: new EngineConstructionTemplate(
                constructionTemplateId,
                form.constructionType.trim(),
                [patternTemplateId],
                [],
                [],
                uniqueSorted(form.slots.map((slot) => slot.role.trim()).filter(Boolean)),
                form.tags,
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
                form.notes.trim()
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
                        Save Template
                    </button>
                </section>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <SelectField label="Construction Type" name="constructionType" value={form.constructionType} options={constructionTypeOptions} onChange={handleChange} required />
                </div>
                <Field label="Korean Template" name="koreanTemplate" value={form.koreanTemplate} onChange={handleChange} required />
                <TemplateWithSlotChips template={form.koreanTemplate} className={styles.templatePreview} />
                <Field label="English Template" name="englishTemplate" value={form.englishTemplate} onChange={handleChange} required />
                <TemplateWithSlotChips template={form.englishTemplate} className={styles.templatePreview} />
                <TagPicker label="Pattern Tags" selectedTags={form.tags} availableTags={availableTags} onChange={(tags) => setForm((currentForm) => ({ ...currentForm, tags }))} />
                <div className={styles.slotEditorList}>
                    <div className={styles.slotEditorHeader}>
                        <strong>Slots</strong>
                        <button type="button" className={styles.secondaryButton} onClick={addSlot}>Add Slot</button>
                    </div>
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

function SlotEditorCard({
    slot,
    index,
    slots,
    configLists,
    morphemes,
    alterationDefinitions,
    onChange,
    onRemove,
}: {
    slot: SlotFormState;
    index: number;
    slots: SlotFormState[];
    configLists: ConfigListMap;
    morphemes: EngineMorpheme[];
    alterationDefinitions: EngineAlterationDefinition[];
    onChange: (updates: Partial<SlotFormState>) => void;
    onRemove: () => void;
}) {
    const categoryOptions = configValues(configLists, "morphemeCategories", slot.category);
    const roleOptions = configValues(configLists, "slotRoles", slot.role);
    const linkedSlotOptions = slots
        .map((candidate) => candidate.id.trim())
        .filter((slotId) => slotId !== "" && slotId !== slot.id);
    const fallbackOptions = uniqueSorted([
        ...morphemes.map((morpheme) => morpheme.getId()),
        ...(slot.fallbackMorphemeId ? [slot.fallbackMorphemeId] : []),
    ]);
    const alterationOptions = uniqueSorted([
        ...alterationDefinitions.map((definition) => definition.id),
        ...slot.alterationDefinitionIds,
    ]);

    function handleSlotChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        onChange({
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        } as Partial<SlotFormState>);
    }

    return (
        <section className={styles.slotEditorCard}>
            <div className={styles.slotCardHeader}>
                <strong>{slot.id || `Slot ${index + 1}`}</strong>
                <button type="button" className={styles.dangerButton} onClick={onRemove}>Remove</button>
            </div>
            <div className={styles.slotGrid}>
                <Field label="Slot Id" name="id" value={slot.id} onChange={handleSlotChange} required />
                <SelectField label="Category" name="category" value={slot.category} options={categoryOptions} onChange={handleSlotChange} required />
                <SelectField label="Role" name="role" value={slot.role} options={roleOptions} onChange={handleSlotChange} required />
                <label className={styles.formField}>
                    Chance To Include
                    <input name="chanceToInclude" type="number" min="0" max="1" step="0.01" value={slot.chanceToInclude} onChange={handleSlotChange} />
                </label>
                <SelectField label="Linked Slot" name="linkedSlotId" value={slot.linkedSlotId} options={linkedSlotOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Fallback Morpheme" name="fallbackMorphemeId" value={slot.fallbackMorphemeId} options={fallbackOptions} onChange={handleSlotChange} allowEmpty />
                <SelectField label="Required Number System" name="requiredNumberSystem" value={slot.requiredNumberSystem} options={numberSystemOptions} onChange={handleSlotChange} allowEmpty />
                <label className={styles.formField}>
                    Min Numeric Value
                    <input name="minNumericValue" type="number" value={slot.minNumericValue} onChange={handleSlotChange} />
                </label>
                <label className={styles.formField}>
                    Max Numeric Value
                    <input name="maxNumericValue" type="number" value={slot.maxNumericValue} onChange={handleSlotChange} />
                </label>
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
            <div className={styles.twoColumnForm}>
                <TagPicker label="Allowed Tags" selectedTags={slot.allowedTags} availableTags={configLists.tags ?? []} onChange={(allowedTags) => onChange({ allowedTags })} />
                <TagPicker label="Blocked Tags" selectedTags={slot.blockedTags} availableTags={configLists.tags ?? []} onChange={(blockedTags) => onChange({ blockedTags })} />
            </div>
            <label className={styles.formField}>
                Slot Notes
                <textarea name="notes" value={slot.notes} onChange={handleSlotChange} rows={2} />
            </label>
        </section>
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
                                    <button type="button" className={styles.dangerButton} onClick={() => removeAlteration(index)}>Remove</button>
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
        hasBatchim: modal.morpheme?.getHasBatchim() ?? false,
        formality: modal.morpheme?.getFormality() ?? "neutral",
        numberSystem: modal.morpheme?.getNumberSystem() ?? "",
        numericValue: modal.morpheme?.getNumericValue() === null || modal.morpheme?.getNumericValue() === undefined
            ? ""
            : String(modal.morpheme.getNumericValue()),
        notes: modal.morpheme?.getNotes() ?? "",
    }));
    const [selectedMorphemeTemplateId, setSelectedMorphemeTemplateId] = useState("");
    const [templateSaveId, setTemplateSaveId] = useState("");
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

        setForm((currentForm) => ({
            ...currentForm,
            category: morphemeTemplate.getCategory(),
            tags: morphemeTemplate.getDefaultTags(),
            naturalnessTags: morphemeTemplate.getDefaultNaturalnessTags(),
            formality: morphemeTemplate.getDefaultFormality(),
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
                form.tags,
                form.naturalnessTags,
                form.formality,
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
            new EngineMorpheme(
                form.id.trim(),
                form.korean.trim(),
                form.english.trim(),
                form.category.trim(),
                form.tags,
                form.isEnabled,
                form.hasBatchim,
                form.formality,
                form.notes.trim(),
                form.naturalnessTags,
                form.numberSystem || null,
                parseOptionalNumber(form.numericValue)
            ),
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
                        Save Template
                    </button>
                </section>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <SelectField label="Category" name="category" value={form.category} options={categoryOptions} onChange={handleChange} required />
                </div>
                <div className={styles.twoColumnForm}>
                    <Field label="Korean" name="korean" value={form.korean} onChange={handleChange} required />
                    <Field label="English" name="english" value={form.english} onChange={handleChange} required />
                </div>
                <SelectField label="Number System" name="numberSystem" value={form.numberSystem} options={numberSystemOptions} onChange={handleChange} allowEmpty />
                <label className={styles.formField}>
                    Numeric Value
                    <input name="numericValue" type="number" value={form.numericValue} onChange={handleChange} />
                </label>
                <TagPicker label="Morpheme Tags" selectedTags={form.tags} availableTags={configLists.tags ?? []} onChange={(tags) => setForm((currentForm) => ({ ...currentForm, tags }))} />
                <TagPicker label="Naturalness Tags" selectedTags={form.naturalnessTags} availableTags={naturalnessTags} onChange={(nextNaturalnessTags) => setForm((currentForm) => ({ ...currentForm, naturalnessTags: nextNaturalnessTags }))} />
                <label className={styles.formField}>
                    Formality
                    <select name="formality" value={form.formality} onChange={handleChange}>
                        <option value="casual">casual</option>
                        <option value="neutral">neutral</option>
                        <option value="polite">polite</option>
                        <option value="formal">formal</option>
                    </select>
                </label>
                <div className={styles.checkboxGroup}>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" name="isEnabled" checked={form.isEnabled} onChange={handleChange} />
                        <span>Enabled</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                        <input type="checkbox" name="hasBatchim" checked={form.hasBatchim} onChange={handleChange} />
                        <span>Has batchim</span>
                    </label>
                </div>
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
    onClose,
    onSubmit,
    onSaveTemplate,
}: {
    modal: Extract<EditorModal, { kind: "alteration" }>;
    configLists: ConfigListMap;
    alterationTemplates: EngineAlterationTemplate[];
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
        notes: modal.definition?.notes ?? "",
        rules: modal.definition?.rules ?? [createRule(0)],
    }));
    const [selectedAlterationTemplateId, setSelectedAlterationTemplateId] = useState("");
    const [templateSaveId, setTemplateSaveId] = useState("");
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

        setForm((currentForm) => ({
            ...currentForm,
            label: currentForm.label || alterationTemplate.getLabel(),
            kind: alterationTemplate.getDefaultKind(),
            canChangeHostWord: alterationTemplate.getCanChangeHostWord(),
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
                cloneAlterationRules(form.rules)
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
                        Save Template
                    </button>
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
                <button type="button" className={styles.dangerButton} onClick={onRemove}>Remove</button>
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
                <button type="button" className={styles.dangerButton} onClick={onRemove}>Remove</button>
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
                <button type="button" className={styles.dangerButton} onClick={onRemove}>Remove</button>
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
