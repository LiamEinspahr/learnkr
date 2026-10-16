/* The Config Lists tab: variant groups, the editable vocabularies, and the template lists. */

import { useState, type FormEvent, type ReactNode } from "react";
import type { EngineVariantOptions } from "../../../../engine/structure/engine-variant/EngineVariant";
import styles from "../../EnginePage.module.css";
import { DangerButton } from "../editor-controls/EditorControls";

/* The axes a generation rolls, each with the values it admits. A group is a list like any other
vocabulary entry, so each one reuses VocabularyBlock; what this adds is creating and removing the
groups themselves, which is the part that used to require a code change. */
export function VariantGroupsBlock({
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

export function VocabularyBlock({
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
export function TemplateListBlock({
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

export function VocabularyObjectBlock({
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
