import { useCallback, useState } from "react";
import Modal from "../modal/Modal";
import { useConfirm } from "../confirm-dialog/useConfirm";
import type { FlashcardCollection } from "../../services/flashcardService";
import type { FlashcardNote } from "../../flashcards/structure/FlashcardNote";
import NoteEditor from "./NoteEditor";
import styles from "./NoteEditorDialog.module.css";

type NoteEditorDialogProps = {
    collection: FlashcardCollection | null;
    isOpen: boolean;
    /* Null opens Anki's Add window; a note opens it for editing. */
    note: FlashcardNote | null;
    onClose: () => void;
    onCollectionChanged: () => void;
};

/* The note editor in a window: "Add" from the review and browse pages, "Edit" from the review
screen. Closing with unsaved changes asks first. */
export default function NoteEditorDialog({ collection, isOpen, note, onClose, onCollectionChanged }: NoteEditorDialogProps) {
    const confirm = useConfirm();
    const [isDirty, setIsDirty] = useState(false);

    const handleClose = useCallback(() => {
        if (!isDirty) {
            onClose();
            return;
        }

        confirm({ cancelLabel: "Keep Editing", confirmLabel: "Discard", message: "Your changes to this note have not been saved.", title: "Discard changes?" })
            .then((shouldDiscard) => {
                if (shouldDiscard) {
                    setIsDirty(false);
                    onClose();
                }
            })
            .catch(console.error);
    }, [confirm, isDirty, onClose]);

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title={note ? "Edit Note" : "Add"} closeOnBackdropClick={false} className={styles.dialog}>
            {collection ? (
                <NoteEditor
                    key={note?.id ?? "add"}
                    collection={collection}
                    note={note}
                    onCollectionChanged={onCollectionChanged}
                    onDirtyChange={setIsDirty}
                    onSaved={note ? () => onClose() : undefined}
                />
            ) : (
                <p>Loading…</p>
            )}
        </Modal>
    );
}
