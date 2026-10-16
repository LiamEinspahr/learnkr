import { useEffect, useMemo, useState } from "react";
import { auth } from "../../../../lib/firebase";
import { saveFlashcardChanges } from "../../../../services/flashcardService";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import { getNextCardPosition } from "../../../../flashcards/cycle/editing/NoteEditing";
import { planNotetypeSave, validateNotetype } from "../../../../flashcards/cycle/editing/NotetypeEditing";
import { DEFAULT_DECK_ID } from "../../../../flashcards/defaults/BuiltInFlashcardDefaults";
import type { FlashcardNotetype } from "../../../../flashcards/structure/FlashcardNotetype";
import FieldsTab from "../fields-tab/FieldsTab";
import TemplatesTab from "../templates-tab/TemplatesTab";
import styles from "./NotetypeEditor.module.css";

type NotetypeEditorProps = {
    collection: FlashcardCollection;
    noteCount: number;
    notetype: FlashcardNotetype;
    onDelete: () => void;
    onDirtyChange: (isDirty: boolean) => void;
    onSaved: () => Promise<void>;
};

/* Edits a draft of one notetype; nothing is written until Save. Saving shows what it will do to
existing cards before doing it — removing a card type deletes that type's cards, adding one gives
existing notes new cards. */
export default function NotetypeEditor({ collection, noteCount, notetype, onDelete, onDirtyChange, onSaved }: NotetypeEditorProps) {
    const confirm = useConfirm();
    const [draft, setDraft] = useState<FlashcardNotetype>(notetype);
    const [tab, setTab] = useState<"fields" | "cards">("cards");
    /* Bumped by Discard, so the tabs drop their own half-typed state too. */
    const [resetCount, setResetCount] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(notetype), [draft, notetype]);
    const sampleNote = useMemo(() => collection.notes.find((note) => note.notetypeId === notetype.id) ?? null, [collection.notes, notetype.id]);
    const sampleDeckName = useMemo(() => {
        const card = sampleNote ? collection.cards.find((candidate) => candidate.noteId === sampleNote.id) : undefined;

        return collection.decks.find((deck) => deck.id === card?.deckId)?.name ?? "Default";
    }, [collection, sampleNote]);

    useEffect(() => {
        onDirtyChange(isDirty);
    }, [isDirty, onDirtyChange]);

    function change(next: FlashcardNotetype) {
        setDraft(next);
        setMessage(null);
    }

    async function save() {
        const user = auth.currentUser;

        if (!user || isSaving) {
            return;
        }

        const problems = validateNotetype(draft);

        if (problems.length > 0) {
            setError(problems.join(" "));
            return;
        }

        const plan = planNotetypeSave({
            cards: collection.cards,
            defaultDeckId: DEFAULT_DECK_ID,
            draft,
            nextPosition: getNextCardPosition(collection.cards),
            notes: collection.notes,
            now: new Date(),
            original: notetype,
        });

        if (plan.deletedCardIds.length > 0) {
            const removedNames = notetype.templates.filter((template) => !draft.templates.some((kept) => kept.id === template.id)).map((template) => template.name);
            const shouldContinue = await confirm({
                confirmLabel: "Save and Delete Cards",
                message: `Removing ${removedNames.join(", ")} deletes ${plan.deletedCardIds.length} card${plan.deletedCardIds.length === 1 ? "" : "s"} and their schedules. Review history is kept.`,
                title: "Delete cards?",
            });

            if (!shouldContinue) {
                return;
            }
        }

        setIsSaving(true);
        setError(null);

        try {
            await saveFlashcardChanges(user.uid, { cards: plan.newCards, deletedCardIds: plan.deletedCardIds, notetypes: [plan.notetype] });
            setDraft(plan.notetype);
            const parts = [
                plan.newCards.length > 0 ? `${plan.newCards.length} new card${plan.newCards.length === 1 ? "" : "s"}` : "",
                plan.deletedCardIds.length > 0 ? `${plan.deletedCardIds.length} card${plan.deletedCardIds.length === 1 ? "" : "s"} deleted` : "",
            ].filter(Boolean);

            setMessage(parts.length > 0 ? `Saved: ${parts.join(", ")}.` : "Saved.");
            await onSaved();
        } catch (saveError) {
            console.error("Failed to save note type:", saveError);
            setError("The note type could not be saved. Check your connection and try again.");
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <div className={editingStyles.stack}>
            <div className={editingStyles.row}>
                <input
                    className={`${editingStyles.input} ${styles.name}`}
                    value={draft.name}
                    aria-label="Note type name"
                    onChange={(event) => change({ ...draft, name: event.target.value })}
                />
                <span className={editingStyles.hint}>{noteCount} note{noteCount === 1 ? "" : "s"}</span>
                <div className={editingStyles.spacer} />
                <button
                    type="button"
                    className={editingStyles.button}
                    disabled={notetype.isBuiltIn}
                    title={notetype.isBuiltIn ? "Built-in note types cannot be deleted" : undefined}
                    onClick={onDelete}
                >
                    Delete
                </button>
                <button
                    type="button"
                    className={editingStyles.button}
                    disabled={!isDirty || isSaving}
                    onClick={() => {
                        setDraft(notetype);
                        setResetCount((count) => count + 1);
                        setError(null);
                    }}
                >
                    Discard
                </button>
                <button type="button" className={editingStyles.primaryButton} disabled={!isDirty || isSaving} onClick={() => { save().catch(console.error); }}>
                    {isSaving ? "Saving…" : "Save"}
                </button>
            </div>
            {error && <p className={editingStyles.error}>{error}</p>}
            {message && <p className={editingStyles.success}>{message}</p>}
            {notetype.kind === "engine" && (
                <p className={editingStyles.hint}>An engine note type's fields are filled by the sentence engine when a card is shown.</p>
            )}

            <div className={editingStyles.tabs}>
                <button type="button" className={tab === "cards" ? editingStyles.activeTab : editingStyles.tab} onClick={() => setTab("cards")}>Cards</button>
                <button type="button" className={tab === "fields" ? editingStyles.activeTab : editingStyles.tab} onClick={() => setTab("fields")}>Fields</button>
            </div>

            {tab === "fields" ? (
                <FieldsTab key={resetCount} draft={draft} onChange={change} />
            ) : (
                <TemplatesTab key={resetCount} deckName={sampleDeckName} draft={draft} onChange={change} sampleNote={sampleNote} />
            )}
        </div>
    );
}
