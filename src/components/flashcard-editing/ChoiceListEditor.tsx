import { useId, useState } from "react";
import { parseChoiceList, serializeChoiceList } from "../../flashcards/cycle/quiz/QuizFormat";
import type { ChoiceItem } from "../../flashcards/cycle/quiz/QuizFormat";
import FieldEditor from "./FieldEditor";
import type { StoredMedia } from "./fieldMedia";
import styles from "./FlashcardEditing.module.css";
import listStyles from "./ChoiceListEditor.module.css";

type ChoiceListEditorProps = {
    autoFocus?: boolean;
    description: string;
    /* Multiple choice: exactly one row is ticked. Select-all: any number. */
    isSingleAnswer: boolean;
    /* "choice" or "statement", for the row labels and buttons. */
    itemLabel: string;
    label: string;
    onChange: (value: string) => void;
    onUpload: (file: File | Blob, name: string) => Promise<StoredMedia | null>;
    urlsByName: Map<string, string>;
    value: string;
};

type Row = ChoiceItem & { id: number };

const MINIMUM_ROWS = 2;

/* Row keys only need to be unique while the editor is open. */
let nextRowId = 0;

function toRows(value: string): Row[] {
    const items = parseChoiceList(value);

    while (items.length < MINIMUM_ROWS) {
        items.push({ explanation: "", isMarked: false, text: "" });
    }

    return items.map((item) => ({ ...item, id: nextRowId++ }));
}

/* A choice list field (QuizFormat) edited as rows: a tick for the correct choice (or a statement
that applies), the choice itself and its optional explanation, each a small rich-text editor so
pictures and audio work as in any field.

The rows are held here and written to the field on every change; they are only rebuilt from the
field when it changes from outside (another note, the type switch), so an empty row being typed
into is not dropped mid-edit. */
export default function ChoiceListEditor(props: ChoiceListEditorProps) {
    const groupName = useId();
    const [rows, setRows] = useState<Row[]>(() => toRows(props.value));
    /* The field value these rows were built from or last wrote; anything else came from outside. */
    const [knownValue, setKnownValue] = useState(props.value);

    if (props.value !== knownValue) {
        setKnownValue(props.value);
        setRows(toRows(props.value));
    }

    function update(next: Row[]) {
        const serialized = serializeChoiceList(next);

        setRows(next);
        setKnownValue(serialized);
        props.onChange(serialized);
    }

    function changeRow(id: number, change: Partial<ChoiceItem>) {
        update(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
    }

    function toggleMark(id: number) {
        update(rows.map((row) => {
            if (props.isSingleAnswer) {
                return { ...row, isMarked: row.id === id };
            }

            return row.id === id ? { ...row, isMarked: !row.isMarked } : row;
        }));
    }

    function move(index: number, offset: -1 | 1) {
        const next = [...rows];
        const [row] = next.splice(index, 1);

        next.splice(index + offset, 0, row);
        update(next);
    }

    const markLabel = props.isSingleAnswer ? "Correct" : "Applies";

    return (
        <div className={listStyles.list} role="group" aria-label={props.label}>
            <div className={styles.row}>
                <span className={styles.label}>{props.label}</span>
                {props.description && <span className={styles.hint}>{props.description}</span>}
            </div>

            {rows.map((row, index) => (
                <div key={row.id} className={`${listStyles.item} ${row.isMarked ? listStyles.marked : ""}`}>
                    <div className={listStyles.itemHeader}>
                        <label className={listStyles.mark}>
                            <input
                                type={props.isSingleAnswer ? "radio" : "checkbox"}
                                name={props.isSingleAnswer ? groupName : undefined}
                                checked={row.isMarked}
                                onChange={() => toggleMark(row.id)}
                            />
                            {markLabel}
                        </label>
                        <span className={listStyles.number}>{props.itemLabel} {index + 1}</span>
                        <div className={styles.spacer} />
                        <button type="button" className={styles.smallButton} disabled={index === 0} onClick={() => move(index, -1)} aria-label="Move up">↑</button>
                        <button type="button" className={styles.smallButton} disabled={index === rows.length - 1} onClick={() => move(index, 1)} aria-label="Move down">↓</button>
                        <button type="button" className={styles.smallButton} disabled={rows.length <= 1} onClick={() => update(rows.filter((other) => other.id !== row.id))} aria-label={`Remove ${props.itemLabel} ${index + 1}`}>
                            Remove
                        </button>
                    </div>
                    <FieldEditor
                        compact
                        autoFocus={props.autoFocus && index === 0}
                        description={`${props.itemLabel[0].toUpperCase()}${props.itemLabel.slice(1)} ${index + 1}`}
                        getNextClozeNumber={null}
                        label={props.itemLabel[0].toUpperCase() + props.itemLabel.slice(1)}
                        onChange={(text) => changeRow(row.id, { text })}
                        onUpload={props.onUpload}
                        urlsByName={props.urlsByName}
                        value={row.text}
                    />
                    <FieldEditor
                        compact
                        description="Optional"
                        getNextClozeNumber={null}
                        label="Explanation"
                        onChange={(explanation) => changeRow(row.id, { explanation })}
                        onUpload={props.onUpload}
                        urlsByName={props.urlsByName}
                        value={row.explanation}
                    />
                </div>
            ))}

            <div className={styles.row}>
                <button type="button" className={styles.smallButton} onClick={() => setRows([...rows, { explanation: "", id: nextRowId++, isMarked: false, text: "" }])}>
                    Add {props.itemLabel}
                </button>
            </div>
        </div>
    );
}
