/* One slot in the pattern editor, with its header, learner notes and alteration chain. */

import { useState, type ChangeEvent, type ReactNode } from "react";
import type { EngineAlterationDefinition } from "../../../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineMorpheme } from "../../../../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineSlotKind } from "../../../../engine/structure/engine-slot/EngineSlotKind";
import { getEligibleMorphemesForSlot } from "../../../../engine/structure/engine-slot/EngineSlotEligibility";
import styles from "../../EnginePage.module.css";
import type { ConfigListMap, SlotFormState } from "../../engineEditorTypes";
import { configValues, shouldShowNumericFields, slotFromForm, uniqueSorted, withCurrentValue } from "../../engineEditorForms";
import { DangerButton, Field, SelectField, TagPicker } from "../editor-controls/EditorControls";
import { numberSystemOptions } from "../../engineEditorOptions";

export function SlotEditorCard({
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
