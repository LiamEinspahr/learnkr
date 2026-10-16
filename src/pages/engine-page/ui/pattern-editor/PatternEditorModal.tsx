import { useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import type { EngineAlterationDefinition } from "../../../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { EngineMorpheme } from "../../../../engine/structure/engine-morpheme/EngineMorpheme";
import { EnginePattern } from "../../../../engine/structure/engine-pattern/EnginePattern";
import { EngineConstructionTemplate } from "../../../../engine/structure/engine-template/EngineConstructionTemplate";
import { EnginePatternTemplate } from "../../../../engine/structure/engine-template/EnginePatternTemplate";
import styles from "../../EnginePage.module.css";
import type { ConfigListMap, EditorModal, PatternFormState, PatternTemplateSavePayload, SlotFormState } from "../../engineEditorTypes";
import { configValues, createSlotForm, deepCopy, getMissingSlotIds, patternTemplateSlotFromForm, patternTemplateSlotToForm, slotFromForm, slotToForm, uniqueSorted } from "../../engineEditorForms";
import { Field, ModalFooter, SelectField, TagPicker } from "../editor-controls/EditorControls";
import { SlotOrderWarnings, TemplateReconciliation, TemplateWithSlotChips } from "./PatternTemplateChecks";
import { englishVariantKeys } from "../../engineEditorOptions";
import { SlotEditorCard } from "./SlotEditorCard";

export function PatternEditorModal({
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
