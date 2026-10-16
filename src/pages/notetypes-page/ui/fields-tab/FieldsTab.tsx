import { useState } from "react";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import type { FlashcardNotetype } from "../../../../flashcards/structure/FlashcardNotetype";
import {
    addField,
    isProtectedField,
    moveItem,
    removeField,
    renameField,
    validateFieldName,
} from "../../../../flashcards/cycle/editing/NotetypeEditing";
import styles from "./FieldsTab.module.css";

type FieldsTabProps = {
    draft: FlashcardNotetype;
    onChange: (draft: FlashcardNotetype) => void;
};

/* Anki's Fields window. A rename is applied when the name box is left (or Enter is pressed), not
per keystroke: renaming also rewrites the card templates, and passing through an intermediate name
that matches another field would merge the two. */
export default function FieldsTab({ draft, onChange }: FieldsTabProps) {
    const [newName, setNewName] = useState("");
    const [error, setError] = useState<string | null>(null);

    function add() {
        const problem = validateFieldName(newName, draft.fields.map((field) => field.name));

        if (problem) {
            setError(problem);
            return;
        }

        onChange(addField(draft, newName));
        setNewName("");
        setError(null);
    }

    return (
        <div className={editingStyles.stack}>
            <p className={editingStyles.hint}>
                Renaming a field updates the card types that use it. Removing one leaves its {"{{name}}"} in the card types (flagged on the Cards tab); its text disappears from each note the next time that note is saved.
            </p>

            <ol className={styles.list}>
                {draft.fields.map((field, index) => (
                    <FieldRow
                        key={field.id}
                        canMoveDown={index < draft.fields.length - 1}
                        canMoveUp={index > 0}
                        description={field.description}
                        isProtected={isProtectedField(draft, field.id)}
                        isSortField={draft.sortFieldId === field.id}
                        name={field.name}
                        otherNames={draft.fields.filter((other) => other.id !== field.id).map((other) => other.name)}
                        onDescription={(description) => onChange({ ...draft, fields: draft.fields.map((candidate) => (candidate.id === field.id ? { ...candidate, description } : candidate)) })}
                        onMove={(offset) => onChange({ ...draft, fields: moveItem(draft.fields, index, offset) })}
                        onRemove={() => onChange(removeField(draft, field.id))}
                        onRename={(name) => onChange(renameField(draft, field.id, name))}
                        onSortField={() => onChange({ ...draft, sortFieldId: field.id })}
                        isOnlyField={draft.fields.length === 1}
                    />
                ))}
            </ol>

            <div className={editingStyles.row}>
                <input
                    className={`${editingStyles.input} ${styles.grow}`}
                    placeholder="New field name"
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            add();
                        }
                    }}
                />
                <button type="button" className={editingStyles.button} onClick={add} disabled={newName.trim() === ""}>Add Field</button>
            </div>
            {error && <p className={editingStyles.error}>{error}</p>}
        </div>
    );
}

type FieldRowProps = {
    canMoveDown: boolean;
    canMoveUp: boolean;
    description: string;
    isOnlyField: boolean;
    isProtected: boolean;
    isSortField: boolean;
    name: string;
    onDescription: (description: string) => void;
    onMove: (offset: -1 | 1) => void;
    onRemove: () => void;
    onRename: (name: string) => void;
    onSortField: () => void;
    otherNames: string[];
};

function FieldRow(props: FieldRowProps) {
    const [name, setName] = useState(props.name);
    const [error, setError] = useState<string | null>(null);

    /* Reads the box itself rather than state, so a blur that follows a keystroke in the same tick
    still sees the latest text. */
    function commit(current: string) {
        if (current.trim() === props.name) {
            setName(props.name);
            setError(null);
            return;
        }

        const problem = validateFieldName(current, props.otherNames);

        if (problem) {
            setError(problem);
            return;
        }

        setError(null);
        props.onRename(current);
    }

    return (
        <li className={styles.item}>
            <div className={editingStyles.row}>
                <input
                    className={`${editingStyles.input} ${styles.name}`}
                    value={name}
                    aria-label="Field name"
                    onChange={(event) => setName(event.target.value)}
                    onBlur={(event) => commit(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            commit(event.currentTarget.value);
                        }
                    }}
                />
                <label className={styles.sortChoice} title="The browser and duplicate check use this field">
                    <input type="radio" checked={props.isSortField} onChange={props.onSortField} /> Sort by
                </label>
                <div className={editingStyles.spacer} />
                <button type="button" className={editingStyles.smallButton} disabled={!props.canMoveUp} onClick={() => props.onMove(-1)} aria-label="Move up">↑</button>
                <button type="button" className={editingStyles.smallButton} disabled={!props.canMoveDown} onClick={() => props.onMove(1)} aria-label="Move down">↓</button>
                <button
                    type="button"
                    className={editingStyles.smallButton}
                    disabled={props.isProtected || props.isOnlyField}
                    title={props.isProtected ? "This built-in field is used by the app and cannot be removed" : undefined}
                    onClick={props.onRemove}
                >
                    Remove
                </button>
            </div>
            <input
                className={`${editingStyles.input} ${styles.description}`}
                value={props.description}
                placeholder="Description (shown in the empty field while editing)"
                onChange={(event) => props.onDescription(event.target.value)}
            />
            {error && <p className={editingStyles.error}>{error}</p>}
        </li>
    );
}
