import { useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import type { EngineAlterationDefinition, EngineAlterationRule } from "../../../../engine/structure/engine-alteration-definition/EngineAlterationDefinition";
import { getDefinitionVariants, type EngineVariantOptions } from "../../../../engine/structure/engine-variant/EngineVariant";
import { EngineAlterationTemplate } from "../../../../engine/structure/engine-template/EngineAlterationTemplate";
import styles from "../../EnginePage.module.css";
import type { AlterationFormState, AlterationTemplateSavePayload, ConfigListMap, EditorModal } from "../../engineEditorTypes";
import { cloneAlterationRules, createRule, deepCopy, getAlterationConditionTypes, getAlterationDefaultTarget, getAlterationOperationTypes, getEditableVariantGroups, pruneDefinitionVariants } from "../../engineEditorForms";
import { Field, ModalFooter } from "../editor-controls/EditorControls";
import { RuleEditorCard } from "./RuleEditorCard";

export function AlterationEditorModal({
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
