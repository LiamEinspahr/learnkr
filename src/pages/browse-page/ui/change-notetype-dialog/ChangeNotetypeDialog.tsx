import { useMemo, useState } from "react";
import Modal from "../../../../components/modal/Modal";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import { auth } from "../../../../lib/firebase";
import { moveReviewLogEntries, saveFlashcardChanges } from "../../../../services/flashcardService";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import {
    describeCardKey,
    findReusedSourceKeys,
    getDefaultCardMap,
    getDefaultFieldMap,
    getSourceCardKeys,
    getTargetCardKeys,
    planChangeNotetype,
} from "../../../../flashcards/cycle/editing/ChangeNotetype";
import type { CardMap, FieldMap } from "../../../../flashcards/cycle/editing/ChangeNotetype";
import { isFieldEmpty } from "../../../../flashcards/cycle/template/TemplateParser";
import type { FlashcardNotetype } from "../../../../flashcards/structure/FlashcardNotetype";
import styles from "./ChangeNotetypeDialog.module.css";

type ChangeNotetypeDialogProps = {
    collection: FlashcardCollection;
    noteIds: string[];
    onChanged: () => void;
    onClose: () => void;
};

const NOTHING = "";

/* Anki's Change Note Type window, for the notes selected in the browser (all of one type). The
mapping starts from Anki's defaults — fields by name then position, cards by position — and the
summary underneath says exactly what will happen before anything is written. Mounted only while
open. */
export default function ChangeNotetypeDialog({ collection, noteIds, onChanged, onClose }: ChangeNotetypeDialogProps) {
    const confirm = useConfirm();
    const notes = useMemo(() => collection.notes.filter((note) => noteIds.includes(note.id)), [collection.notes, noteIds]);
    const cards = useMemo(() => collection.cards.filter((card) => noteIds.includes(card.noteId)), [collection.cards, noteIds]);
    const from = collection.notetypes.find((notetype) => notetype.id === notes[0]?.notetypeId);
    const targets = useMemo(
        () => collection.notetypes.filter((notetype) => notetype.kind !== "engine").sort((a, b) => a.name.localeCompare(b.name)),
        [collection.notetypes]
    );
    const sourceKeys = useMemo(() => (from ? getSourceCardKeys(from, cards) : []), [from, cards]);
    const defaults = (to: FlashcardNotetype) => ({
        cardMap: getDefaultCardMap(sourceKeys, getTargetCardKeys(to, sourceKeys)),
        fieldMap: from ? getDefaultFieldMap(from, to) : {},
        toId: to.id,
    });
    const [mapping, setMapping] = useState<{ cardMap: CardMap; fieldMap: FieldMap; toId: string } | null>(() => {
        const first = targets.find((notetype) => notetype.id !== from?.id) ?? targets[0];

        return first ? defaults(first) : null;
    });
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const to = targets.find((notetype) => notetype.id === mapping?.toId);

    const plan = useMemo(
        () => (from && to && mapping ? planChangeNotetype({ cardMap: mapping.cardMap, cards, fieldMap: mapping.fieldMap, from, notes, now: new Date(), to }) : null),
        [from, to, mapping, cards, notes]
    );

    if (!from || !to || !mapping || !plan) {
        return (
            <Modal isOpen onClose={onClose} title="Change Note Type">
                <p className={editingStyles.error}>{from?.kind === "engine" ? "Engine notes cannot change note type." : "Nothing to change."}</p>
            </Modal>
        );
    }

    const targetKeys = getTargetCardKeys(to, sourceKeys);
    const reused = findReusedSourceKeys(mapping.cardMap);
    const mappedFieldIds = new Set(Object.values(mapping.fieldMap).filter((id): id is string => id !== null));
    const lostFields = from.fields.filter((field) => !mappedFieldIds.has(field.id) && notes.some((note) => !isFieldEmpty(note.fields[field.id])));
    const removedCards = cards.length - plan.keptCardCount;
    const canChange = reused.length === 0 && plan.notesWithoutCards.length === 0 && !isSaving;

    async function change() {
        const user = auth.currentUser;

        if (!user || !plan || !canChange) {
            return;
        }

        if (removedCards > 0 || lostFields.length > 0) {
            const shouldChange = await confirm({
                confirmLabel: "Change Note Type",
                message: [
                    removedCards > 0 ? `${removedCards} card${removedCards === 1 ? "" : "s"} will be deleted (review history is kept).` : "",
                    lostFields.length > 0 ? `The text in ${lostFields.map((field) => field.name).join(", ")} will be dropped.` : "",
                ].filter(Boolean).join(" "),
                title: "Change note type?",
            });

            if (!shouldChange) {
                return;
            }
        }

        setIsSaving(true);
        setError(null);

        try {
            await saveFlashcardChanges(user.uid, { cards: plan.cards, deletedCardIds: plan.deletedCardIds, notes: plan.notes });

            if (plan.cardIdChanges.size > 0) {
                await moveReviewLogEntries(user.uid, plan.cardIdChanges);
            }

            onChanged();
        } catch (changeError) {
            console.error("Failed to change note type:", changeError);
            setError("The notes could not be changed. Check your connection and try again; changing again is safe.");
            setIsSaving(false);
        }
    }

    const footer = (
        <>
            <button type="button" className={editingStyles.button} onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="button" className={editingStyles.primaryButton} onClick={() => { change().catch(console.error); }} disabled={!canChange}>
                {isSaving ? "Changing…" : `Change ${notes.length} Note${notes.length === 1 ? "" : "s"}`}
            </button>
        </>
    );

    return (
        <Modal isOpen onClose={onClose} title="Change Note Type" footer={footer} className={styles.dialog}>
            <div className={editingStyles.stack}>
                <div className={editingStyles.row}>
                    <span className={editingStyles.hint}>{notes.length} note{notes.length === 1 ? "" : "s"} of <b>{from.name}</b> →</span>
                    <select
                        className={`${editingStyles.select} ${styles.grow}`}
                        value={to.id}
                        onChange={(event) => {
                            const next = targets.find((notetype) => notetype.id === event.target.value);

                            if (next) {
                                setMapping(defaults(next));
                            }
                        }}
                    >
                        {targets.map((notetype) => <option key={notetype.id} value={notetype.id}>{notetype.name}</option>)}
                    </select>
                </div>

                <div className={styles.columns}>
                    <section className={styles.mapping}>
                        <h3 className={styles.heading}>Fields</h3>
                        {to.fields.map((field) => (
                            <label key={field.id} className={styles.mapRow}>
                                <span className={styles.from}>
                                    <select
                                        className={editingStyles.select}
                                        value={mapping.fieldMap[field.id] ?? NOTHING}
                                        onChange={(event) => setMapping({ ...mapping, fieldMap: { ...mapping.fieldMap, [field.id]: event.target.value || null } })}
                                    >
                                        <option value={NOTHING}>(nothing)</option>
                                        {from.fields.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
                                    </select>
                                </span>
                                <span className={styles.arrow}>→</span>
                                <span className={styles.to}>{field.name}</span>
                            </label>
                        ))}
                    </section>

                    <section className={styles.mapping}>
                        <h3 className={styles.heading}>Cards</h3>
                        {targetKeys.map((key) => (
                            <label key={key} className={styles.mapRow}>
                                <span className={styles.from}>
                                    <select
                                        className={editingStyles.select}
                                        value={mapping.cardMap[key] ?? NOTHING}
                                        onChange={(event) => setMapping({ ...mapping, cardMap: { ...mapping.cardMap, [key]: event.target.value || null } })}
                                    >
                                        <option value={NOTHING}>(nothing)</option>
                                        {sourceKeys.map((source) => <option key={source} value={source}>{describeCardKey(from, source)}</option>)}
                                    </select>
                                </span>
                                <span className={styles.arrow}>→</span>
                                <span className={styles.to}>{describeCardKey(to, key)}</span>
                            </label>
                        ))}
                    </section>
                </div>

                <ul className={styles.summary}>
                    <li>{plan.keptCardCount === 1 ? "1 card keeps its" : `${plan.keptCardCount} cards keep their`} schedule and review history.</li>
                    {plan.newCardCount > 0 && <li>{plan.newCardCount} new card{plan.newCardCount === 1 ? "" : "s"} will be created.</li>}
                    {removedCards > 0 && <li className={styles.bad}>{removedCards} card{removedCards === 1 ? "" : "s"} will be deleted.</li>}
                    {lostFields.length > 0 && <li className={styles.bad}>Text in {lostFields.map((field) => field.name).join(", ")} is not carried over.</li>}
                </ul>

                {reused.length > 0 && <p className={editingStyles.error}>Each old card can continue as only one new card.</p>}
                {plan.notesWithoutCards.length > 0 && (
                    <p className={editingStyles.error}>
                        {plan.notesWithoutCards.length} note{plan.notesWithoutCards.length === 1 ? " would" : "s would"} be left with no cards. Map a card, or a field that a card type shows.
                    </p>
                )}
                {plan.notesNeedingFixes.length > 0 && (
                    <p className={editingStyles.warning}>
                        {plan.notesNeedingFixes.length} note{plan.notesNeedingFixes.length === 1 ? "" : "s"} will need editing before {plan.notesNeedingFixes.length === 1 ? "it" : "they"} can be saved again — for example: {plan.notesNeedingFixes[0].problems[0]}
                        {to.kind !== "cloze" && plan.notesNeedingFixes[0].problems.some((problem) => /choice|statement/.test(problem)) && " (lists are one item per line, like “[x] answer || why”)"}
                    </p>
                )}
                {error && <p className={editingStyles.error}>{error}</p>}
            </div>
        </Modal>
    );
}
