import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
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
import { EngineMorpheme } from "../../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import { EnginePattern } from "../../engine/structure/engine-pattern/EnginePattern";
import { EngineConstructionTemplate } from "../../engine/structure/engine-template/EngineConstructionTemplate";
import { EnginePatternTemplate } from "../../engine/structure/engine-template/EnginePatternTemplate";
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
    notes: string;
};

type MorphemeFormState = {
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

type AlterationFormState = {
    id: string;
    label: string;
    korean: string;
    kind: EngineAlterationKind;
    canChangeHostWord: boolean;
    notes: string;
    rules: EngineAlterationRule[];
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
        slot.alterationDefinitionIds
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
        notes: slot.notes.trim(),
    };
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
    const [outputs, setOutputs] = useState<EngineOutputView[]>([]);
    const [configSearch, setConfigSearch] = useState("");
    const [collapsedItems, setCollapsedItems] = useState<Record<string, boolean>>({});
    const [editorModal, setEditorModal] = useState<EditorModal>(null);
    const [patterns, setPatterns] = useState(() => [...engineStructureTestData.getPatterns()]);
    const [morphemes, setMorphemes] = useState(() => [...engineStructureTestData.getMorphemes()]);
    const [alterationDefinitions, setAlterationDefinitions] = useState(() => [...defaultEngineAlterationDefinitions]);
    const [patternTemplates, setPatternTemplates] = useState(() => [...engineStructureTestData.getPatternTemplates()]);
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
                    setPatternTemplates(savedConfig.patternTemplates.length > 0
                        ? savedConfig.patternTemplates
                        : [...engineStructureTestData.getPatternTemplates()]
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
                        patternTemplates,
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
                patternTemplates,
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
    }, [alterationDefinitions, configLists, constructionTemplates, morphemes, patternTemplates, patterns]);

    const activeStructure = useMemo(() => new EngineStructure(
        "editableEngineStructure",
        morphemes,
        patterns,
        true,
        "Editable engine structure for local Engine page configuration.",
        [],
        [],
        [],
        [],
        [],
        patternTemplates,
        [],
        constructionTemplates
    ), [constructionTemplates, morphemes, patternTemplates, patterns]);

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
        const output = selectedPatternId === "random"
            ? generator.generateFromStructure(activeStructure, alterationDefinitions)
            : generator.generateFromPatternId(activeStructure, selectedPatternId, alterationDefinitions);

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
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertMorpheme}
                />
            )}

            {editorModal?.kind === "alteration" && (
                <AlterationEditorModal
                    modal={editorModal}
                    configLists={configLists}
                    onClose={() => setEditorModal(null)}
                    onSubmit={upsertAlterationDefinition}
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
}: {
    label: string;
    name: string;
    value: string;
    options: string[];
    onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
    required?: boolean;
    allowEmpty?: boolean;
}) {
    return (
        <label className={styles.formField}>
            {label}
            <select name={name} value={value} onChange={onChange} required={required}>
                {allowEmpty && <option value="">None</option>}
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
            </div>
            <AlterationChainPicker
                alterationDefinitionIds={slot.alterationDefinitionIds}
                alterationOptions={alterationOptions}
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
    onChange,
}: {
    alterationDefinitionIds: string[];
    alterationOptions: string[];
    onChange: (alterationDefinitionIds: string[]) => void;
}) {
    const [selectedAlterationId, setSelectedAlterationId] = useState("");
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
                    {availableOptions.map((option) => (
                        <option key={option} value={option}>{option}</option>
                    ))}
                </select>
                <button type="button" className={styles.secondaryButton} onClick={addAlteration}>Add</button>
            </div>
            {alterationDefinitionIds.length === 0 ? (
                <p className={styles.emptyText}>No alteration chain.</p>
            ) : (
                <div className={styles.chainList}>
                    {alterationDefinitionIds.map((alterationDefinitionId, index) => (
                        <div key={`${alterationDefinitionId}-${index}`} className={styles.chainItem}>
                            <span className={styles.chip}>{index + 1}. {alterationDefinitionId}</span>
                            <div className={styles.valueActions}>
                                <button type="button" className={styles.secondaryButton} disabled={index === 0} onClick={() => moveAlteration(index, -1)}>Up</button>
                                <button type="button" className={styles.secondaryButton} disabled={index === alterationDefinitionIds.length - 1} onClick={() => moveAlteration(index, 1)}>Down</button>
                                <button type="button" className={styles.dangerButton} onClick={() => removeAlteration(index)}>Remove</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function MorphemeEditorModal({
    modal,
    configLists,
    onClose,
    onSubmit,
}: {
    modal: Extract<EditorModal, { kind: "morpheme" }>;
    configLists: ConfigListMap;
    onClose: () => void;
    onSubmit: (morpheme: EngineMorpheme, originalId?: string) => void;
}) {
    const originalId = modal.morpheme?.getId();
    const [form, setForm] = useState<MorphemeFormState>(() => ({
        id: modal.morpheme?.getId() ?? "",
        korean: modal.morpheme?.getKorean() ?? "",
        english: modal.morpheme?.getEnglish() ?? "",
        category: modal.morpheme?.getCategory() ?? "",
        tags: modal.morpheme?.getTags() ?? [],
        isEnabled: modal.morpheme?.getIsEnabled() ?? true,
        hasBatchim: modal.morpheme?.getHasBatchim() ?? false,
        formality: modal.morpheme?.getFormality() ?? "neutral",
        notes: modal.morpheme?.getNotes() ?? "",
    }));
    const categoryOptions = configValues(configLists, "morphemeCategories", form.category);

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
            new EngineMorpheme(
                form.id.trim(),
                form.korean.trim(),
                form.english.trim(),
                form.category.trim(),
                form.tags,
                form.isEnabled,
                form.hasBatchim,
                form.formality,
                form.notes.trim()
            ),
            originalId
        );
    }

    return (
        <Modal isOpen onClose={onClose} title={modal.mode === "add" ? "Add Morpheme" : "Edit Morpheme"} footer={<ModalFooter formId="engine-morpheme-form" onClose={onClose} />}>
            <form id="engine-morpheme-form" className={styles.modalForm} onSubmit={handleSubmit}>
                <div className={styles.twoColumnForm}>
                    <Field label="Id" name="id" value={form.id} onChange={handleChange} required />
                    <SelectField label="Category" name="category" value={form.category} options={categoryOptions} onChange={handleChange} required />
                </div>
                <div className={styles.twoColumnForm}>
                    <Field label="Korean" name="korean" value={form.korean} onChange={handleChange} required />
                    <Field label="English" name="english" value={form.english} onChange={handleChange} required />
                </div>
                <TagPicker label="Morpheme Tags" selectedTags={form.tags} availableTags={configLists.tags ?? []} onChange={(tags) => setForm((currentForm) => ({ ...currentForm, tags }))} />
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
    onClose,
    onSubmit,
}: {
    modal: Extract<EditorModal, { kind: "alteration" }>;
    configLists: ConfigListMap;
    onClose: () => void;
    onSubmit: (definition: EngineAlterationDefinition, originalId?: string) => void;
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

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
        const { name, value, type } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: type === "checkbox" && "checked" in event.target ? event.target.checked : value,
        }));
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
