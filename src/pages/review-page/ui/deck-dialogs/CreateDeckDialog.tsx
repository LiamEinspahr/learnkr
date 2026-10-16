import { useState } from "react";
import Modal from "../../../../components/modal/Modal";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import { auth } from "../../../../lib/firebase";
import { saveFlashcardChanges } from "../../../../services/flashcardService";
import { planCreateDeck } from "../../../../flashcards/cycle/editing/DeckEditing";
import type { FlashcardDeck } from "../../../../flashcards/structure/FlashcardDeck";

type CreateDeckDialogProps = {
    decks: FlashcardDeck[];
    isOpen: boolean;
    onClose: () => void;
    onCreated: () => void;
};

/* Anki's Create Deck. "Korean::Grammar" makes a subdeck, creating "Korean" too if needed. Mounted
only while open, so it always starts empty. */
export default function CreateDeckDialog({ decks, isOpen, onClose, onCreated }: CreateDeckDialogProps) {
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    async function create() {
        const user = auth.currentUser;

        if (!user || isSaving) {
            return;
        }

        const plan = planCreateDeck(name, decks, new Date());

        if (plan.error !== null) {
            setError(plan.error);
            return;
        }

        setIsSaving(true);

        try {
            await saveFlashcardChanges(user.uid, { decks: plan.decks });
            onCreated();
        } catch (saveError) {
            console.error("Failed to create deck:", saveError);
            setError("The deck could not be created.");
            setIsSaving(false);
        }
    }

    const footer = (
        <>
            <button type="button" className={editingStyles.button} onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="button" className={editingStyles.primaryButton} onClick={() => { create().catch(console.error); }} disabled={isSaving}>
                {isSaving ? "Creating…" : "Create"}
            </button>
        </>
    );

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create Deck" footer={footer}>
            <div className={editingStyles.stack}>
                <label className={editingStyles.stack}>
                    <span className={editingStyles.label}>Name</span>
                    <input
                        className={editingStyles.input}
                        autoFocus
                        value={name}
                        placeholder="Use :: for a subdeck, e.g. Korean::Grammar"
                        onChange={(event) => setName(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                create().catch(console.error);
                            }
                        }}
                    />
                </label>
                {error && <p className={editingStyles.error}>{error}</p>}
            </div>
        </Modal>
    );
}
