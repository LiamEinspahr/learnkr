import { useEffect, useMemo, useReducer, useState } from "react";
import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { useNavigate, useParams } from "react-router-dom";
import { auth } from "../../lib/firebase";
import { getFlashcardCollection } from "../../services/flashcardService";
import { initialReviewPageState, reviewPageReducer } from "./reducer/ReviewPageReducer";
import DeckList from "./ui/deck-list/DeckList";
import ReviewSession from "./ui/review-session/ReviewSession";
import ImportAnkiDialog from "./ui/anki-dialogs/ImportAnkiDialog";
import ExportAnkiDialog from "./ui/anki-dialogs/ExportAnkiDialog";
import NoteEditorDialog from "../../components/flashcard-editing/NoteEditorDialog";
import CreateDeckDialog from "./ui/deck-dialogs/CreateDeckDialog";
import DeckSettingsDialog from "./ui/deck-dialogs/DeckSettingsDialog";
import { useEngineRuntime } from "../../components/flashcard-editing/useEngineRuntime";
import { buildEngineAvailabilityCheck } from "../../flashcards/cycle/engine/EngineCardGeneration";
import type { FlashcardCollection } from "../../services/flashcardService";
import styles from "./ReviewPage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

/* /review lists decks with today's counts; /review/:deckId studies one deck (and its subdecks).
The collection is the session copy shared with the vocabulary page, so moving between pages costs
no reads; every save updates that copy, and an import's documents are already in it. */
export default function ReviewPage() {
    return (
        <ConfirmDialogProvider>
            <ReviewPageContent />
        </ConfirmDialogProvider>
    );
}

function ReviewPageContent() {
    const pageTitle = usePageTitle("review");
    const { deckId } = useParams<{ deckId?: string }>();
    const navigate = useNavigate();
    const [state, dispatch] = useReducer(reviewPageReducer, initialReviewPageState);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [isExportOpen, setIsExportOpen] = useState(false);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isCreateDeckOpen, setIsCreateDeckOpen] = useState(false);
    /* The deck whose settings dialog is open, if any. */
    const [settingsDeckId, setSettingsDeckId] = useState<string | null>(null);
    /* The collection as last loaded, for the note editor (which needs notes as a list). */
    const [collection, setCollection] = useState<FlashcardCollection | null>(null);
    /* Bumped after an import or a note edit, so the page picks up the session copy again (no reads). */
    const [reloadToken, setReloadToken] = useState(0);

    /* The sentence engine is loaded only when there are engine cards. Until it arrives they are
    held back like any card the engine cannot serve. */
    const hasEngineCards = useMemo(
        () => state.cards.some((card) => state.notetypesById.get(card.notetypeId)?.kind === "engine"),
        [state.cards, state.notetypesById]
    );
    const engine = useEngineRuntime(hasEngineCards);
    const isCardAvailable = useMemo(
        () => buildEngineAvailabilityCheck({ notesById: state.notesById, notetypesById: state.notetypesById, runtime: engine.runtime }),
        [state.notesById, state.notetypesById, engine.runtime]
    );

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;

        let isActive = true;

        getFlashcardCollection(user.uid)
            .then((collection) => {
                if (isActive) {
                    setCollection(collection);
                    dispatch({ type: "SET_COLLECTION", payload: collection });
                }
            })
            .catch((error) => {
                console.error("Failed to load flashcards:", error);

                if (isActive) {
                    dispatch({ type: "SET_ERROR", payload: "Failed to load flashcards." });
                }
            });

        return () => {
            isActive = false;
        };
    }, [reloadToken]);

    return (
        <main className={`page ${styles.page}`}>
            <div className={`card ${styles.card}`}>
                {!deckId && (
                    <>
                        <h1 className={styles.title}>{pageTitle}</h1>
                        <p className={`muted-text ${styles.description}`}>
                            Pick a deck to study. Counts show what is waiting today, within each deck's daily limits.
                        </p>
                    </>
                )}

                {state.loading && <p className={styles.status}>Loading...</p>}
                {state.error && <p className={styles.error}>{state.error}</p>}
                {engine.error && <p className={styles.error}>{engine.error}</p>}

                {!state.loading && !state.error && !deckId && (
                    <div className={styles.toolbar}>
                        <button type="button" className={styles.toolbarButton} onClick={() => setIsAddOpen(true)}>Add</button>
                        <button type="button" className={styles.toolbarButton} onClick={() => navigate("/browse")}>Browse</button>
                        <button type="button" className={styles.toolbarButton} onClick={() => navigate("/notetypes")}>Note Types</button>
                        <button type="button" className={styles.toolbarButton} onClick={() => setIsCreateDeckOpen(true)}>Create Deck</button>
                        <span className={styles.toolbarGap} />
                        <button type="button" className={styles.toolbarButton} onClick={() => setIsImportOpen(true)}>Import Anki File</button>
                        <button type="button" className={styles.toolbarButton} onClick={() => setIsExportOpen(true)}>Export to Anki</button>
                    </div>
                )}

                <ImportAnkiDialog
                    isOpen={isImportOpen}
                    onClose={() => setIsImportOpen(false)}
                    onImported={() => setReloadToken((token) => token + 1)}
                />
                <ExportAnkiDialog decks={state.decks} isOpen={isExportOpen} onClose={() => setIsExportOpen(false)} />
                <NoteEditorDialog
                    collection={collection}
                    isOpen={isAddOpen}
                    note={null}
                    onClose={() => setIsAddOpen(false)}
                    onCollectionChanged={() => setReloadToken((token) => token + 1)}
                />

                {isCreateDeckOpen && (
                    <CreateDeckDialog
                        decks={state.decks}
                        isOpen
                        onClose={() => setIsCreateDeckOpen(false)}
                        onCreated={() => {
                            setIsCreateDeckOpen(false);
                            setReloadToken((token) => token + 1);
                        }}
                    />
                )}
                {collection && settingsDeckId && (
                    <DeckSettingsDialog
                        key={settingsDeckId}
                        collection={collection}
                        deckId={settingsDeckId}
                        onClose={() => setSettingsDeckId(null)}
                        onChanged={() => {
                            setSettingsDeckId(null);
                            setReloadToken((token) => token + 1);
                        }}
                    />
                )}

                {!state.loading && !state.error && !deckId && (
                    <DeckList
                        cards={state.cards}
                        deckConfigs={state.deckConfigs}
                        decks={state.decks}
                        isCardAvailable={isCardAvailable}
                        onOptions={setSettingsDeckId}
                        onStudy={(id) => navigate(`/review/${encodeURIComponent(id)}`)}
                    />
                )}

                {!state.loading && !state.error && deckId && (
                    <ReviewSession
                        deckId={deckId}
                        dispatch={dispatch}
                        engineRuntime={engine.runtime}
                        isCardAvailable={isCardAvailable}
                        onCollectionChanged={() => setReloadToken((token) => token + 1)}
                        onExit={() => navigate("/review")}
                        state={state}
                    />
                )}
            </div>
        </main>
    );
}
