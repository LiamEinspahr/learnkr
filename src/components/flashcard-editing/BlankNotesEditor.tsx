import { useState } from "react";
import { parseBlankNotes, parseBlanks, serializeBlankNotes } from "../../flashcards/cycle/quiz/QuizFormat";
import { stripHtml } from "../../flashcards/cycle/template/TemplateRenderer";
import FieldEditor from "./FieldEditor";
import type { StoredMedia } from "./fieldMedia";
import styles from "./FlashcardEditing.module.css";
import listStyles from "./ChoiceListEditor.module.css";

type BlankNotesEditorProps = {
    /* The fill-in-the-blanks text these notes explain, or null if the notetype has none. */
    blanksText: string | null;
    label: string;
    onChange: (value: string) => void;
    onUpload: (file: File | Blob, name: string) => Promise<StoredMedia | null>;
    urlsByName: Map<string, string>;
    value: string;
};

/* One optional explanation per blank, listed beside the blank's answer. Blanks sharing a cloze
number share an explanation. A note for a blank that has since been removed is kept until this
field is next edited, so cutting and re-pasting a blank does not lose it. */
export default function BlankNotesEditor(props: BlankNotesEditorProps) {
    const [notes, setNotes] = useState(() => parseBlankNotes(props.value));
    const [knownValue, setKnownValue] = useState(props.value);

    if (props.value !== knownValue) {
        setKnownValue(props.value);
        setNotes(parseBlankNotes(props.value));
    }

    const blanks = parseBlanks(props.blanksText ?? "");
    const numbers = [...new Set(blanks.map((blank) => blank.clozeNumber))].sort((a, b) => a - b);

    function change(clozeNumber: number, note: string) {
        const next = new Map(notes).set(clozeNumber, note);
        const current = new Map([...next].filter(([number]) => numbers.includes(number)));
        const serialized = serializeBlankNotes(current);

        setNotes(next);
        setKnownValue(serialized);
        props.onChange(serialized);
    }

    return (
        <div className={listStyles.list} role="group" aria-label={props.label}>
            <span className={styles.label}>{props.label}</span>
            {numbers.length === 0 ? (
                <p className={styles.hint}>Each blank in the text gets its own optional explanation here.</p>
            ) : (
                numbers.map((clozeNumber) => (
                    <div key={clozeNumber} className={listStyles.item}>
                        <div className={listStyles.itemHeader}>
                            <span className={listStyles.number}>Blank {clozeNumber}</span>
                            <span className={listStyles.answer}>
                                {blanks.filter((blank) => blank.clozeNumber === clozeNumber).map((blank) => stripHtml(blank.answer)).join(", ")}
                            </span>
                        </div>
                        <FieldEditor
                            compact
                            description="Optional"
                            getNextClozeNumber={null}
                            label="Explanation"
                            onChange={(note) => change(clozeNumber, note)}
                            onUpload={props.onUpload}
                            urlsByName={props.urlsByName}
                            value={notes.get(clozeNumber) ?? ""}
                        />
                    </div>
                ))
            )}
        </div>
    );
}
