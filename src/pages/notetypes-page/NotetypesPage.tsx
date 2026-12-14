import { useCallback, useMemo, useState } from "react";
import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { useNavigate } from "react-router-dom";
import { auth } from "../../lib/firebase";
import { saveFlashcardChanges } from "../../services/flashcardService";
import { useConfirm } from "../../components/confirm-dialog/useConfirm";
import { useFlashcardCollection } from "../../components/flashcard-editing/useFlashcardCollection";
import editingStyles from "../../components/flashcard-editing/FlashcardEditing.module.css";
import { collectNotetypeContents } from "../../flashcards/cycle/editing/NotetypeEditing";
import type { FlashcardNotetype } from "../../flashcards/structure/FlashcardNotetype";
import NotetypeEditor from "./ui/notetype-editor/NotetypeEditor";
import AddNotetypeDialog from "./ui/add-notetype-dialog/AddNotetypeDialog";
import styles from "./NotetypesPage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

/* Anki's Manage Note Types: every notetype with how many notes use it, and the selected one's
fields, card types and styling. Built-in notetypes can be edited but not deleted. */
export default function NotetypesPage() {
    return (
        <ConfirmDialogProvider>
            <NotetypesPageContent />
        </ConfirmDialogProvider>
    );
}

function NotetypesPageContent() {
    const pageTitle = usePageTitle("notetypes");
    const navigate = useNavigate();
    const confirm = useConfirm();
    const { collection, error, refresh } = useFlashcardCollection();
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [pageError, setPageError] = useState<string | null>(null);

    const noteCounts = useMemo(() => {
        const counts = new Map<string, number>();

        for (const note of collection?.notes ?? []) {
            counts.set(note.notetypeId, (counts.get(note.notetypeId) ?? 0) + 1);
        }

        return counts;
    }, [collection]);
    const notetypes = useMemo(() => [...(collection?.notetypes ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [collection]);
    const selected = notetypes.find((notetype) => notetype.id === selectedId) ?? notetypes[0] ?? null;
    const handleDirtyChange = useCallback((dirty: boolean) => setIsDirty(dirty), []);

    async function select(id: string) {
        if (id === selected?.id) {
            return;
        }

        if (isDirty) {
            const shouldDiscard = await confirm({
                cancelLabel: "Keep Editing",
                confirmLabel: "Discard",
                message: "Your changes to this note type have not been saved.",
                title: "Discard changes?",
            });

            if (!shouldDiscard) {
                return;
            }
        }

        setIsDirty(false);
        setSelectedId(id);
    }

    async function deleteNotetype(notetype: FlashcardNotetype) {
        const user = auth.currentUser;

        if (!user || !collection || notetype.isBuiltIn) {
            return;
        }

        const contents = collectNotetypeContents(notetype.id, collection.notes, collection.cards);
        const shouldDelete = await confirm({
            confirmLabel: "Delete",
            message: contents.noteIds.length > 0
                ? `“${notetype.name}” and its ${contents.noteIds.length} note${contents.noteIds.length === 1 ? "" : "s"} (${contents.cardIds.length} card${contents.cardIds.length === 1 ? "" : "s"}) will be deleted. Review history is kept.`
                : `“${notetype.name}” has no notes and will be deleted.`,
            title: "Delete note type?",
        });

        if (!shouldDelete) {
            return;
        }

        try {
            await saveFlashcardChanges(user.uid, {
                deletedCardIds: contents.cardIds,
                deletedNoteIds: contents.noteIds,
                deletedNotetypeIds: [notetype.id],
            });
            setIsDirty(false);
            setSelectedId(null);
            await refresh();
        } catch (deleteError) {
            console.error("Failed to delete note type:", deleteError);
            setPageError("The note type could not be deleted.");
        }
    }

    return (
        <main className={`page ${styles.page}`}>
            <div className={`card ${styles.card}`}>
                <div className={styles.titleRow}>
                    <h1 className={styles.title}>{pageTitle}</h1>
                    <div className={editingStyles.row}>
                        <button type="button" className={editingStyles.button} onClick={() => navigate("/browse")}>Browse</button>
                    </div>
                </div>

                {error && <p className={editingStyles.error}>{error}</p>}
                {pageError && <p className={editingStyles.error}>{pageError}</p>}
                {!collection && !error && <p className={editingStyles.hint}>Loading…</p>}

                {collection && (
                    <div className={styles.layout}>
                        <aside className={styles.list}>
                            {notetypes.map((notetype) => (
                                <button
                                    key={notetype.id}
                                    type="button"
                                    className={`${styles.listItem} ${notetype.id === selected?.id ? styles.listItemActive : ""}`}
                                    onClick={() => { select(notetype.id).catch(console.error); }}
                                >
                                    <span className={styles.listName}>{notetype.name}</span>
                                    <span className={styles.listMeta}>
                                        {noteCounts.get(notetype.id) ?? 0} note{(noteCounts.get(notetype.id) ?? 0) === 1 ? "" : "s"}
                                        {notetype.kind !== "standard" && ` · ${notetype.kind}`}
                                        {notetype.isBuiltIn && " · built-in"}
                                    </span>
                                </button>
                            ))}
                            <button type="button" className={editingStyles.primaryButton} onClick={() => setIsAddOpen(true)}>Add Note Type</button>
                        </aside>

                        <section className={styles.editor}>
                            {selected ? (
                                <NotetypeEditor
                                    key={selected.id}
                                    collection={collection}
                                    noteCount={noteCounts.get(selected.id) ?? 0}
                                    notetype={selected}
                                    onDelete={() => { deleteNotetype(selected).catch(console.error); }}
                                    onDirtyChange={handleDirtyChange}
                                    onSaved={() => refresh()}
                                />
                            ) : (
                                <p className={editingStyles.hint}>No note types.</p>
                            )}
                        </section>
                    </div>
                )}
            </div>

            {collection && (
                <AddNotetypeDialog
                    collection={collection}
                    isOpen={isAddOpen}
                    onClose={() => setIsAddOpen(false)}
                    onCreated={(id) => {
                        setIsAddOpen(false);
                        refresh()
                            .then(() => {
                                setIsDirty(false);
                                setSelectedId(id);
                            })
                            .catch(console.error);
                    }}
                />
            )}
        </main>
    );
}
