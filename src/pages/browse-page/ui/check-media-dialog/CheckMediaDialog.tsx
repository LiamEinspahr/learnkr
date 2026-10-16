import { useEffect, useState } from "react";
import Modal from "../../../../components/modal/Modal";
import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import { auth } from "../../../../lib/firebase";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import { deleteMediaFiles, listMediaFiles } from "../../../../services/mediaService";
import { checkMedia } from "../../../../flashcards/cycle/editing/MediaCheck";
import type { MediaCheckResult } from "../../../../flashcards/cycle/editing/MediaCheck";
import { buildMediaSearch } from "../../../../flashcards/cycle/editing/NoteSearch";
import styles from "./CheckMediaDialog.module.css";

type CheckMediaDialogProps = {
    collection: FlashcardCollection;
    isOpen: boolean;
    onClose: () => void;
    /* Shows the notes that use a missing file, by searching the browser for them. */
    onShowNotes: (query: string) => void;
};

/* Anki's Tools › Check Media: lists files cards refer to that are not stored, and stored files
nothing refers to, with the option to delete the unused ones. Mounted only while open, so every
opening checks afresh. */
export default function CheckMediaDialog({ collection, isOpen, onClose, onShowNotes }: CheckMediaDialogProps) {
    const confirm = useConfirm();
    const [result, setResult] = useState<MediaCheckResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [runToken, setRunToken] = useState(0);

    useEffect(() => {
        const user = auth.currentUser;

        if (!user) {
            return undefined;
        }

        let isActive = true;

        listMediaFiles(user.uid)
            .then((storedNames) => {
                if (isActive) {
                    setResult(checkMedia({ notes: collection.notes, notetypes: collection.notetypes, storedNames }));
                }
            })
            .catch((listError) => {
                console.error("Failed to list media:", listError);

                if (isActive) {
                    setError("Could not list your media files. Is Cloud Storage set up?");
                }
            });

        return () => {
            isActive = false;
        };
        // Re-run after a deletion, not on every collection change while open.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [runToken]);

    async function deleteUnused() {
        const user = auth.currentUser;

        if (!user || !result || result.unused.length === 0) {
            return;
        }

        const count = result.unused.length;
        const shouldDelete = await confirm({
            confirmLabel: "Delete",
            message: `${count} file${count === 1 ? "" : "s"} that no note or card type uses will be permanently deleted from storage.`,
            title: "Delete unused media?",
        });

        if (!shouldDelete) {
            return;
        }

        setIsDeleting(true);

        try {
            await deleteMediaFiles(user.uid, result.unused);
            setResult(null);
            setRunToken((token) => token + 1);
        } catch (deleteError) {
            console.error("Failed to delete media:", deleteError);
            setError("Some files could not be deleted.");
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Check Media" className={styles.dialog}>
            <div className={editingStyles.stack}>
                {error && <p className={editingStyles.error}>{error}</p>}
                {!result && !error && <p className={editingStyles.hint}>Checking…</p>}

                {result && (
                    <>
                        <p className={editingStyles.hint}>
                            {result.storedCount} file{result.storedCount === 1 ? "" : "s"} stored · {result.referencedCount} referenced by notes and card types.
                            Files starting with “_” are never counted as unused (templates load them themselves).
                        </p>

                        <section className={editingStyles.stack}>
                            <h3 className={styles.heading}>Missing ({result.missing.length})</h3>
                            {result.missing.length === 0 ? (
                                <p className={editingStyles.hint}>Every file your cards refer to is stored.</p>
                            ) : (
                                <ul className={styles.list}>
                                    {result.missing.map((entry) => (
                                        <li key={entry.name} className={styles.item}>
                                            <span className={styles.name}>{entry.name}</span>
                                            {entry.noteCount > 0 ? (
                                                <button type="button" className={editingStyles.smallButton} onClick={() => onShowNotes(buildMediaSearch(entry.name))}>
                                                    Show {entry.noteCount} note{entry.noteCount === 1 ? "" : "s"}
                                                </button>
                                            ) : (
                                                <span className={editingStyles.hint}>in a card type</span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <section className={editingStyles.stack}>
                            <div className={editingStyles.row}>
                                <h3 className={styles.heading}>Unused ({result.unused.length})</h3>
                                <div className={editingStyles.spacer} />
                                {result.unused.length > 0 && (
                                    <button type="button" className={editingStyles.dangerButton} disabled={isDeleting} onClick={() => { deleteUnused().catch(console.error); }}>
                                        {isDeleting ? "Deleting…" : "Delete Unused"}
                                    </button>
                                )}
                            </div>
                            {result.unused.length === 0 ? (
                                <p className={editingStyles.hint}>Every stored file is in use.</p>
                            ) : (
                                <ul className={styles.list}>
                                    {result.unused.map((name) => <li key={name} className={styles.item}><span className={styles.name}>{name}</span></li>)}
                                </ul>
                            )}
                        </section>
                    </>
                )}
            </div>
        </Modal>
    );
}
