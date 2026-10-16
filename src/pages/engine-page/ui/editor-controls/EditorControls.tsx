/* Small form controls shared by every Engine page editor. */

import { useState, type ChangeEvent, type ReactNode } from "react";
import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import styles from "../../EnginePage.module.css";
import { splitCsv, uniqueSorted } from "../../engineEditorForms";

export function Metric({ label, value }: { label: string; value: number }) {
    return (
        <div className={styles.metric}>
            <strong>{value}</strong>
            <span>{label}</span>
        </div>
    );
}

/* Confirmation lives here rather than at each call site so that every card in the config views
is covered by construction: a new list cannot forget to ask. */
export function CardActions({ onEdit, onDelete, itemLabel }: { onEdit: () => void; onDelete: () => void; itemLabel: string }) {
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
export function DangerButton({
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

export function Field({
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

export function SelectField({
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

export function TagPicker({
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

export function ValueListField({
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

export function ModalFooter({ formId, onClose }: { formId: string; onClose: () => void }) {
    return (
        <>
            <button type="button" className={styles.secondaryButton} onClick={onClose}>Cancel</button>
            <button type="submit" form={formId} className={styles.primaryButton}>Save</button>
        </>
    );
}
