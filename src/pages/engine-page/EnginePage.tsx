import { useMemo, useState } from "react";
import Modal from "../../components/modal/Modal";
import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { EngineGenerator } from "../../engine/cycle/engine-generator/EngineGenerator";
import type { EngineAlterationDefinition } from "../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineGenerationProfile } from "../../engine/structure/engine-generation-profile/EngineGenerationProfile";
import { EngineMorpheme } from "../../engine/structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../engine/structure/engine-pattern/EnginePattern";
import { EngineVariationControl, type EngineHideMode } from "../../engine/structure/engine-variation-control/EngineVariationControl";
import EngineTransferPanel from "./ui/engine-transfer-panel/EngineTransferPanel";
import { buildOutputLogFile, stringifyOutputLogFile } from "./engineOutputLog";
import styles from "./EnginePage.module.css";
import type { AlterationTemplateSavePayload, ConfigTab, EditorModal, EngineOutputView, MainTab, MorphemeTemplateSavePayload, PatternTemplateSavePayload, VariationControlFormState } from "./engineEditorTypes";
import { describeVariantOptions, getPersistenceLabel, resolveHiddenSide, uniqueSorted } from "./engineEditorForms";
import { StorageUsage } from "./ui/storage-usage/StorageUsage";
import { CardActions, DangerButton, Metric } from "./ui/editor-controls/EditorControls";
import { hideModeLabels, hideModes } from "./engineEditorOptions";
import { OutputDetailModal, OutputLearnerNotes } from "./ui/output-details/OutputDetails";
import { TemplateWithSlotChips } from "./ui/pattern-editor/PatternTemplateChecks";
import { TemplateListBlock, VariantGroupsBlock, VocabularyBlock, VocabularyObjectBlock } from "./ui/config-vocabularies/ConfigVocabularies";
import { PatternEditorModal } from "./ui/pattern-editor/PatternEditorModal";
import { MorphemeEditorModal } from "./ui/morpheme-editor/MorphemeEditorModal";
import { AlterationEditorModal } from "./ui/alteration-editor/AlterationEditorModal";
import { GenerationProfileEditorModal } from "./ui/generation-profile-editor/GenerationProfileEditorModal";
import { useEngineConfig } from "./useEngineConfig";
import { usePageTitle } from "../../settings/uiLabels";

const generator = new EngineGenerator(
    "enginePageGenerator",
    "Generator used by the Engine practice page."
);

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
    const pageTitle = usePageTitle("engine");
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
    const {
        patterns,
        setPatterns,
        morphemes,
        setMorphemes,
        alterationDefinitions,
        setAlterationDefinitions,
        generationProfiles,
        setGenerationProfiles,
        naturalnessTags,
        setNaturalnessTags,
        variantGroups,
        setVariantGroups,
        variationControl,
        setVariationControl,
        morphemeTemplates,
        setMorphemeTemplates,
        patternTemplates,
        setPatternTemplates,
        alterationTemplates,
        setAlterationTemplates,
        constructionTemplates,
        setConstructionTemplates,
        configLists,
        setConfigLists,
        persistenceStatus,
        persistenceError,
        storageReport,
        enginePayload,
        applyImportedConfig,
        activeStructure,
    } = useEngineConfig();

    const normalizedConfigSearch = configSearch.trim().toLowerCase();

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
                    <h1 className={styles.title}>{pageTitle}</h1>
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
