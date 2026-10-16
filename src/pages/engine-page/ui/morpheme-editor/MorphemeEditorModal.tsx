import { useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import { EngineMorpheme } from "../../../../engine/structure/engine-morpheme/EngineMorpheme";
import type { EngineMorphemeFormality } from "../../../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import { EngineMorphemeTemplate } from "../../../../engine/structure/engine-template/EngineMorphemeTemplate";
import styles from "../../EnginePage.module.css";
import type { ConfigListMap, EditorModal, MorphemeFormState, MorphemeTemplateSavePayload } from "../../engineEditorTypes";
import { configValues, deepCopy, describeBatchim, parseOptionalNumber, shouldShowNumericFields } from "../../engineEditorForms";
import { Field, ModalFooter, SelectField, TagPicker } from "../editor-controls/EditorControls";
import { formalityOptions, numberSystemOptions } from "../../engineEditorOptions";

export function MorphemeEditorModal({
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
