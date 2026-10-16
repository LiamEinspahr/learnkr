import { useMemo, useState } from "react";
import Modal from "../../../../components/modal/Modal";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import { auth } from "../../../../lib/firebase";
import { saveFlashcardChanges } from "../../../../services/flashcardService";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import { cloneNotetype, nextAvailableName, validateNotetype } from "../../../../flashcards/cycle/editing/NotetypeEditing";
import { createQuizNotetypes, createStockNotetypes } from "../../../../flashcards/defaults/BuiltInFlashcardDefaults";
import type { FlashcardNotetype } from "../../../../flashcards/structure/FlashcardNotetype";

type AddNotetypeDialogProps = {
    collection: FlashcardCollection;
    isOpen: boolean;
    onClose: () => void;
    onCreated: (notetypeId: string) => void;
};

/* Anki's "Add Note Type": start from a fresh stock type ("Add: Basic") or copy an existing one,
customisations included ("Clone: …"). */
export default function AddNotetypeDialog({ collection, isOpen, onClose, onCreated }: AddNotetypeDialogProps) {
    const sources = useMemo(() => {
        const stock = [...createStockNotetypes(new Date()), ...createQuizNotetypes(new Date())].map((notetype) => ({ key: `add:${notetype.id}`, label: `Add: ${notetype.name}`, notetype }));
        const clones = [...collection.notetypes]
            .filter((notetype) => notetype.kind !== "engine")
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((notetype) => ({ key: `clone:${notetype.id}`, label: `Clone: ${notetype.name}`, notetype }));

        return [...stock, ...clones];
    }, [collection.notetypes]);
    const [sourceKey, setSourceKey] = useState(sources[0]?.key ?? "");
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const source = sources.find((candidate) => candidate.key === sourceKey) ?? sources[0];
    const takenNames = collection.notetypes.map((notetype) => notetype.name);
    const suggestedName = source ? nextAvailableName(source.notetype.name, takenNames) : "";

    async function create() {
        const user = auth.currentUser;

        if (!user || !source) {
            return;
        }

        const finalName = name.trim() || suggestedName;

        if (takenNames.some((taken) => taken.toLowerCase() === finalName.toLowerCase())) {
            setError(`There is already a note type called "${finalName}".`);
            return;
        }

        const created: FlashcardNotetype = cloneNotetype(source.notetype, finalName, collection.notetypes.map((notetype) => notetype.id), new Date());
        const problems = validateNotetype(created);

        if (problems.length > 0) {
            setError(problems.join(" "));
            return;
        }

        setIsSaving(true);
        setError(null);

        try {
            await saveFlashcardChanges(user.uid, { notetypes: [created] });
            setName("");
            onCreated(created.id);
        } catch (saveError) {
            console.error("Failed to create note type:", saveError);
            setError("The note type could not be created.");
        } finally {
            setIsSaving(false);
        }
    }

    const footer = (
        <>
            <button type="button" className={editingStyles.button} onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="button" className={editingStyles.primaryButton} onClick={() => { create().catch(console.error); }} disabled={isSaving || !source}>
                {isSaving ? "Creating…" : "Create"}
            </button>
        </>
    );

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Add Note Type" footer={footer}>
            <div className={editingStyles.stack}>
                <label className={editingStyles.stack}>
                    <span className={editingStyles.label}>Start from</span>
                    <select className={editingStyles.select} value={source?.key ?? ""} onChange={(event) => setSourceKey(event.target.value)}>
                        {sources.map((candidate) => <option key={candidate.key} value={candidate.key}>{candidate.label}</option>)}
                    </select>
                </label>
                <label className={editingStyles.stack}>
                    <span className={editingStyles.label}>Name</span>
                    <input
                        className={editingStyles.input}
                        value={name}
                        placeholder={suggestedName}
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
