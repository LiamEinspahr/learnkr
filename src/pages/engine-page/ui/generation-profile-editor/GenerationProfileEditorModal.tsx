import { useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import { EngineGenerationProfile } from "../../../../engine/structure/engine-generation-profile/EngineGenerationProfile";
import type { EngineVariantOptions } from "../../../../engine/structure/engine-variant/EngineVariant";
import type { EngineMorphemeFormality } from "../../../../engine/structure/engine-morpheme/EngineMorphemeFormality";
import styles from "../../EnginePage.module.css";
import type { ConfigListMap, EditorModal, GenerationProfileFormState } from "../../engineEditorTypes";
import { getEditableVariantGroups, pruneProfileVariants } from "../../engineEditorForms";
import { Field, ModalFooter, SelectField, TagPicker } from "../editor-controls/EditorControls";
import { formalityOptions, generationProfileKinds } from "../../engineEditorOptions";

export function GenerationProfileEditorModal({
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
