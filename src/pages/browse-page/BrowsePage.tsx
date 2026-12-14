import { useCallback, useDeferredValue, useMemo, useState } from "react";
import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { useNavigate, useSearchParams } from "react-router-dom";
import { auth } from "../../lib/firebase";
import { saveFlashcardChanges } from "../../services/flashcardService";
import { useConfirm } from "../../components/confirm-dialog/useConfirm";
import NoteEditor from "../../components/flashcard-editing/NoteEditor";
import NoteEditorDialog from "../../components/flashcard-editing/NoteEditorDialog";
import { useFlashcardCollection } from "../../components/flashcard-editing/useFlashcardCollection";
import editingStyles from "../../components/flashcard-editing/FlashcardEditing.module.css";
import { moveCardsToDeck, setCardsSuspended } from "../../flashcards/cycle/editing/NoteEditing";
import { buildNoteSearchContext, searchNotes } from "../../flashcards/cycle/editing/NoteSearch";
import NoteTable from "./ui/note-table/NoteTable";
import type { NoteTableSort } from "./ui/note-table/NoteTable";
import CheckMediaDialog from "./ui/check-media-dialog/CheckMediaDialog";
import ChangeNotetypeDialog from "./ui/change-notetype-dialog/ChangeNotetypeDialog";
import styles from "./BrowsePage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

/* Anki's browser, by note: search, a table of matching notes, and the selected note's editor
beside it. Several notes can be selected (Ctrl/Shift-click) to move, suspend or delete their cards
together. The search lives in the URL (?search=…), so other screens can link to a search. */
export default function BrowsePage() {
    return (
        <ConfirmDialogProvider>
            <BrowsePageContent />
        </ConfirmDialogProvider>
    );
}

function BrowsePageContent() {
    const pageTitle = usePageTitle("browse");
    const navigate = useNavigate();
    const confirm = useConfirm();
    const [searchParams, setSearchParams] = useSearchParams();
    const { collection, error, refresh } = useFlashcardCollection();
    const search = searchParams.get("search") ?? "";
    const deferredSearch = useDeferredValue(search);
    const [sort, setSort] = useState<NoteTableSort>({ direction: "asc", key: "sortField" });
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [currentId, setCurrentId] = useState<string | null>(null);
    const [isEditorDirty, setIsEditorDirty] = useState(false);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isMediaOpen, setIsMediaOpen] = useState(false);
    const [isChangeTypeOpen, setIsChangeTypeOpen] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isWorking, setIsWorking] = useState(false);

    const context = useMemo(
        () => (collection ? buildNoteSearchContext({ ...collection, now: new Date() }) : null),
        [collection]
    );
    const results = useMemo(
        () => (collection && context ? searchNotes(collection.notes, deferredSearch, context) : []),
        [collection, context, deferredSearch]
    );
    const currentNote = collection?.notes.find((note) => note.id === currentId) ?? null;
    const selectedCards = useMemo(
        () => (context ? selectedIds.flatMap((id) => context.cardsByNoteId.get(id) ?? []) : []),
        [context, selectedIds]
    );

    const handleDirtyChange = useCallback((isDirty: boolean) => setIsEditorDirty(isDirty), []);

    async function confirmLeavingEditor(): Promise<boolean> {
        if (!isEditorDirty) {
            return true;
        }

        const shouldDiscard = await confirm({
            cancelLabel: "Keep Editing",
            confirmLabel: "Discard",
            message: "Your changes to the current note have not been saved.",
            title: "Discard changes?",
        });

        if (shouldDiscard) {
            setIsEditorDirty(false);
        }

        return shouldDiscard;
    }

    function handleSelectionChange(ids: string[], current: string | null) {
        if (current === currentId) {
            setSelectedIds(ids);
            return;
        }

        confirmLeavingEditor()
            .then((canLeave) => {
                if (canLeave) {
                    setSelectedIds(ids);
                    setCurrentId(current);
                }
            })
            .catch(console.error);
    }

    async function runAction(work: (userId: string) => Promise<void>) {
        const user = auth.currentUser;

        if (!user) {
            return;
        }

        setIsWorking(true);
        setActionError(null);

        try {
            await work(user.uid);
            await refresh();
        } catch (workError) {
            console.error("Browser action failed:", workError);
            setActionError("That change could not be saved. Check your connection and try again.");
        } finally {
            setIsWorking(false);
        }
    }

    async function deleteSelected() {
        const noteCount = selectedIds.length;
        const cardIds = selectedCards.map((card) => card.id);
        const shouldDelete = await confirm({
            confirmLabel: "Delete",
            message: `${noteCount} note${noteCount === 1 ? "" : "s"} and ${cardIds.length} card${cardIds.length === 1 ? "" : "s"} will be deleted. Their review history is kept.`,
            title: `Delete ${noteCount === 1 ? "note" : "notes"}?`,
        });

        if (!shouldDelete) {
            return;
        }

        const noteIds = [...selectedIds];

        await runAction((userId) => saveFlashcardChanges(userId, { deletedCardIds: cardIds, deletedNoteIds: noteIds }));
        setSelectedIds([]);
        setCurrentId(null);
        setIsEditorDirty(false);
    }

    const allSuspended = selectedCards.length > 0 && selectedCards.every((card) => card.isSuspended);
    /* Change Note Type works on notes of one type at a time, as in Anki. */
    const selectedNotetypeIds = new Set(selectedIds.map((id) => collection?.notes.find((note) => note.id === id)?.notetypeId));
    const canChangeType = selectedIds.length > 0 && selectedNotetypeIds.size === 1;
    const sortedDecks = collection ? [...collection.decks].sort((a, b) => a.name.localeCompare(b.name)) : [];

    return (
        <main className={`page ${styles.page}`}>
            <div className={`card ${styles.card}`}>
                <div className={styles.titleRow}>
                    <h1 className={styles.title}>{pageTitle}</h1>
                    <div className={editingStyles.row}>
                        <button type="button" className={editingStyles.primaryButton} onClick={() => setIsAddOpen(true)} disabled={!collection}>Add</button>
                        <button type="button" className={editingStyles.button} onClick={() => navigate("/notetypes")}>Note Types</button>
                        <button type="button" className={editingStyles.button} onClick={() => setIsMediaOpen(true)} disabled={!collection}>Check Media</button>
                    </div>
                </div>

                <input
                    className={`${editingStyles.input} ${styles.search}`}
                    type="search"
                    value={search}
                    placeholder='Search: 물   deck:Korean   tag:verb   is:due   "a phrase"   -excluded   Korean:물*'
                    onChange={(event) => {
                        const value = event.target.value;

                        setSearchParams(value ? { search: value } : {}, { replace: true });
                    }}
                />

                {error && <p className={editingStyles.error}>{error}</p>}
                {!collection && !error && <p className={editingStyles.hint}>Loading…</p>}

                {collection && (
                    <>
                        <div className={styles.actions}>
                            <span className={editingStyles.hint}>
                                {results.length} note{results.length === 1 ? "" : "s"}
                                {selectedIds.length > 1 && ` · ${selectedIds.length} selected`}
                            </span>
                            <div className={editingStyles.spacer} />
                            {selectedIds.length > 0 && (
                                <>
                                    <select
                                        className={editingStyles.select}
                                        value=""
                                        disabled={isWorking}
                                        onChange={(event) => {
                                            const deckId = event.target.value;
                                            const moved = moveCardsToDeck(selectedCards, deckId, new Date());

                                            if (deckId && moved.length > 0) {
                                                runAction((userId) => saveFlashcardChanges(userId, { cards: moved })).catch(console.error);
                                            }
                                        }}
                                    >
                                        <option value="">Change deck…</option>
                                        {sortedDecks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
                                    </select>
                                    <button
                                        type="button"
                                        className={editingStyles.button}
                                        disabled={isWorking}
                                        onClick={() => {
                                            const changed = setCardsSuspended(selectedCards, !allSuspended, new Date());

                                            runAction((userId) => saveFlashcardChanges(userId, { cards: changed })).catch(console.error);
                                        }}
                                    >
                                        {allSuspended ? "Unsuspend" : "Suspend"}
                                    </button>
                                    <button
                                        type="button"
                                        className={editingStyles.button}
                                        disabled={isWorking || !canChangeType}
                                        title={canChangeType ? "Move these notes to another note type" : "Select notes of one note type"}
                                        onClick={async () => {
                                            if (isEditorDirty && !(await confirm({ cancelLabel: "Keep Editing", confirmLabel: "Discard", message: "Your changes to this note have not been saved.", title: "Discard changes?" }))) {
                                                return;
                                            }

                                            setIsEditorDirty(false);
                                            setIsChangeTypeOpen(true);
                                        }}
                                    >
                                        Change Note Type…
                                    </button>
                                    <button type="button" className={editingStyles.dangerButton} disabled={isWorking} onClick={() => { deleteSelected().catch(console.error); }}>
                                        Delete
                                    </button>
                                </>
                            )}
                        </div>
                        {actionError && <p className={editingStyles.error}>{actionError}</p>}

                        <div className={styles.layout}>
                            <NoteTable
                                collection={collection}
                                context={context!}
                                currentId={currentId}
                                notes={results}
                                onSelectionChange={handleSelectionChange}
                                onSortChange={setSort}
                                selectedIds={selectedIds}
                                sort={sort}
                            />
                            <aside className={styles.editorPane}>
                                {currentNote ? (
                                    <NoteEditor
                                        key={`${currentNote.id}:${currentNote.notetypeId}`}
                                        collection={collection}
                                        note={currentNote}
                                        onCollectionChanged={() => { refresh().catch(console.error); }}
                                        onDirtyChange={handleDirtyChange}
                                    />
                                ) : (
                                    <p className={editingStyles.hint}>Select a note to edit it.</p>
                                )}
                            </aside>
                        </div>
                    </>
                )}
            </div>

            <NoteEditorDialog
                collection={collection}
                isOpen={isAddOpen}
                note={null}
                onClose={() => setIsAddOpen(false)}
                onCollectionChanged={() => { refresh().catch(console.error); }}
            />
            {collection && isChangeTypeOpen && (
                <ChangeNotetypeDialog
                    collection={collection}
                    noteIds={selectedIds}
                    onClose={() => setIsChangeTypeOpen(false)}
                    onChanged={() => {
                        setIsChangeTypeOpen(false);
                        refresh().catch(console.error);
                    }}
                />
            )}
            {collection && isMediaOpen && (
                <CheckMediaDialog
                    collection={collection}
                    isOpen
                    onClose={() => setIsMediaOpen(false)}
                    onShowNotes={(query) => {
                        setIsMediaOpen(false);
                        setSearchParams({ search: query }, { replace: true });
                    }}
                />
            )}
        </main>
    );
}
