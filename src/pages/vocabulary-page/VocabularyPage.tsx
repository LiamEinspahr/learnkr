import { useEffect, useMemo, useReducer, useState } from "react";
import { auth } from "../../lib/firebase";
import { fetchVocabularyWords } from "../../services/vocabularyService";
import { getFlashcardCollection, saveFlashcardChanges } from "../../services/flashcardService";
import type { VocabWord, VocabWordRow } from "../../types/VocabWord";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import SearchBar from "../../components/search-bar/SearchBar";
import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { useConfirm } from "../../components/confirm-dialog/useConfirm";
import type { FlashcardCard } from "../../flashcards/structure/FlashcardCard";
import type { FlashcardDeckConfig } from "../../flashcards/structure/FlashcardDeck";
import type { FlashcardNote } from "../../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../../flashcards/structure/FlashcardNotetype";
import type { FlashcardRating } from "../../flashcards/structure/FlashcardReviewLogEntry";
import { answerCard } from "../../flashcards/cycle/scheduling/AnswerCard";
import { createSchedulingContext } from "../../flashcards/cycle/scheduling/NextCardStates";
import { DEFAULT_ROLLOVER_HOUR } from "../../flashcards/cycle/scheduling/StudyDay";
import { buildMissingCards } from "../../flashcards/cycle/template/CardGeneration";
import {
  createVocabularyDeckConfig,
  VOCABULARY_DECK_ID,
  VOCABULARY_NOTETYPE_ID,
} from "../../flashcards/defaults/BuiltInFlashcardDefaults";
import {
  buildLegacyVocabularyMigration,
  buildVocabularyNote,
  getVocabularyCardId,
  toVocabularyRow,
} from "../../flashcards/vocabulary/VocabularyFlashcards";
import type { VocabularyEntryValues } from "../../flashcards/vocabulary/VocabularyFlashcards";
import styles from "./VocabularyPage.module.css";
import {
  initialVocabularyState,
  vocabularyReducer,
} from "./reducer/VocabularyPageReducer";
import VocabularyPageTableHeaders from "./ui/VocabularyPageTableHeaders";
import VocabularyPageTableRows from "./ui/VocabularyPageTableRows";
import AddVocabularyModal from "./ui/add-vocabulary-modal/AddVocabularyModal";
import DeleteVocabularyModal from "./ui/delete-vocabulary-modal/DeleteVocabularyModal";
import ModifyVocabularyModal from "./ui/modify-vocabulary-modal.tsx/ModifyVocabularyModal";
import ColumnSettingsModal from "./ui/column-settings-modal/ColumnSettingsModal";
import { usePageTitle } from "../../settings/uiLabels";

/* The vocabulary table is a view over the notes of the built-in vocabulary notetype. Each word's
review state is its flashcard's FSRS schedule, so "Mark Reviewed" is an answer (Good) and the
interval it earns grows with each successful review instead of always being two months. */

type VocabularyData = {
  cardsByNoteId: Map<string, FlashcardCard>;
  deckConfig: FlashcardDeckConfig;
  nextPosition: number;
  notesById: Map<string, FlashcardNote>;
  notetype: FlashcardNotetype | null;
};

const emptyData: VocabularyData = {
  cardsByNoteId: new Map(),
  deckConfig: createVocabularyDeckConfig(),
  nextPosition: 1,
  notesById: new Map(),
  notetype: null,
};

type LoadedVocabulary = {
  data: VocabularyData;
  legacyWords: VocabWord[];
};

/* Everything the table needs, fetched with no React state touched, so loading can be awaited by
event handlers and chained from an effect alike. The flashcard collection comes from the session
copy (shared with the review screen); Refresh asks for a full re-read from the server. */
async function fetchVocabularyData(userId: string, forceFullRefresh = false): Promise<LoadedVocabulary> {
  const collection = await getFlashcardCollection(userId, { forceFullRefresh });
  const notetype =
    collection.notetypes.find((candidate) => candidate.id === VOCABULARY_NOTETYPE_ID) ?? null;
  const deck = collection.decks.find((candidate) => candidate.id === VOCABULARY_DECK_ID);
  const deckConfig =
    collection.deckConfigs.find((config) => config.id === deck?.deckConfigId) ??
    createVocabularyDeckConfig();
  const notes = collection.notes.filter((note) => note.notetypeId === VOCABULARY_NOTETYPE_ID);
  const cardIds = new Set(notes.map((note) => getVocabularyCardId(note.id)));
  const cardsByNoteId = new Map(
    collection.cards
      .filter((card) => cardIds.has(card.id))
      .map((card) => [card.noteId, card])
  );
  const highestPosition = collection.cards.reduce(
    (highest, card) => Math.max(highest, card.position),
    0
  );

  return {
    data: {
      cardsByNoteId,
      deckConfig,
      nextPosition: highestPosition + 1,
      notesById: new Map(notes.map((note) => [note.id, note])),
      notetype,
    },
    /* The old list is only offered for conversion while no vocabulary notes exist yet. */
    legacyWords: notes.length === 0 ? await fetchVocabularyWords(userId) : [],
  };
}

/* The confirm provider sits around this page, as on the engine page, because the conversion
button is the one control here that writes a lot at once. */
export default function VocabularyPage() {
  return (
    <ConfirmDialogProvider>
      <VocabularyWorkspace />
    </ConfirmDialogProvider>
  );
}

function VocabularyWorkspace() {
  const pageTitle = usePageTitle("vocabulary");
  const [state, dispatch] = useReducer(
    vocabularyReducer,
    initialVocabularyState
  );
  const confirm = useConfirm();

  const [data, setData] = useState<VocabularyData>(emptyData);
  /* Words still in the old vocabularyWords collection, offered for conversion only while no
  vocabulary notes exist yet. */
  const [legacyWords, setLegacyWords] = useState<VocabWord[]>([]);
  const [isMigrating, setIsMigrating] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isModifyModalOpen, setIsModifyModalOpen] = useState(false);
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);

  function publish(nextData: VocabularyData) {
    const now = new Date();

    setData(nextData);
    dispatch({
      type: "SET_VOCABULARY",
      payload: [...nextData.notesById.values()].map((note) =>
        toVocabularyRow(note, nextData.cardsByNoteId.get(note.id) ?? null, now)
      ),
    });
  }

  function applyLoadedVocabulary(loaded: LoadedVocabulary) {
    publish(loaded.data);
    setLegacyWords(loaded.legacyWords);
  }

  function handleLoadError(error: unknown) {
    console.error("Failed to load vocabulary:", error);
    dispatch({
      type: "SET_ERROR",
      payload: "Failed to load vocabulary words.",
    });
  }

  async function loadVocabulary(forceFullRefresh = false) {
    const user = auth.currentUser;
    if (!user) return;

    dispatch({ type: "SET_LOADING", payload: true });

    try {
      applyLoadedVocabulary(await fetchVocabularyData(user.uid, forceFullRefresh));
    } catch (error) {
      handleLoadError(error);
    }
  }

  /* State is applied in the promise callback, never synchronously in the effect body, and not
  at all once the page has unmounted (navigating away mid-load). */
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    let isActive = true;

    dispatch({ type: "SET_LOADING", payload: true });
    fetchVocabularyData(user.uid)
      .then((loaded) => {
        if (isActive) {
          applyLoadedVocabulary(loaded);
        }
      })
      .catch((error) => {
        if (isActive) {
          handleLoadError(error);
        }
      });

    return () => {
      isActive = false;
    };
    // Runs once on mount; the handlers it calls only use setters and dispatch, which are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleColumns = useMemo(
    () => state.columns.filter((col) => col.isVisible),
    [state.columns]
  );

  const selectedWords = useMemo(
    () =>
      state.vocabulary.filter((word) =>
        state.selectedRowIds.includes(word.id)
      ),
    [state.vocabulary, state.selectedRowIds]
  );

  const selectedWord =
    state.selectedRowIds.length === 1
      ? state.vocabulary.find((word) => word.id === state.selectedRowIds[0]) ??
        null
      : null;

  const filteredWords = useMemo(() => {
    const normalizedSearch = state.search.trim().toLowerCase();

    const filtered = state.vocabulary.filter(
      (word) =>
        normalizedSearch === "" ||
        word.korean.toLowerCase().includes(normalizedSearch) ||
        word.english.toLowerCase().includes(normalizedSearch)
    );

    if (!state.sortKey) {
      return filtered;
    }

    const sorted = [...filtered].sort((a, b) => {
      const aValue = a[state.sortKey!];
      const bValue = b[state.sortKey!];

      /* A null date is a word that has never been reviewed (no last review, no due date yet),
      which makes it the most overdue thing in the table rather than the least — so it sorts
      before every real date instead of landing wherever "null" happens to fall. */
      if (aValue === null || bValue === null) {
        return Number(aValue !== null) - Number(bValue !== null);
      }

      if (aValue instanceof Date && bValue instanceof Date) {
        return aValue.getTime() - bValue.getTime();
      }

      if (typeof aValue === "boolean" && typeof bValue === "boolean") {
        return Number(aValue) - Number(bValue);
      }

      if (typeof aValue === "number" && typeof bValue === "number") {
        return aValue - bValue;
      }

      return String(aValue).localeCompare(String(bValue));
    });

    return state.sortDirection === "asc" ? sorted : sorted.reverse();
  }, [
    state.vocabulary,
    state.search,
    state.sortKey,
    state.sortDirection,
  ]);

  async function handleAddWord(values: VocabularyEntryValues) {
    const user = auth.currentUser;
    if (!user || !data.notetype) return;

    const now = new Date();
    const note = buildVocabularyNote(String(now.getTime()), values, now, now);
    const { cards, nextPosition } = buildMissingCards({
      deckId: VOCABULARY_DECK_ID,
      existingCards: [],
      nextPosition: data.nextPosition,
      note,
      notetype: data.notetype,
      now,
    });

    await saveFlashcardChanges(user.uid, { cards, notes: [note] });

    const cardsByNoteId = new Map(data.cardsByNoteId);
    const card = cards.find((candidate) => candidate.id === getVocabularyCardId(note.id));

    if (card) {
      cardsByNoteId.set(note.id, card);
    }

    publish({
      ...data,
      cardsByNoteId,
      nextPosition,
      notesById: new Map(data.notesById).set(note.id, note),
    });

    setIsAddModalOpen(false);
  }

  /* Read a word, tick it off, carry on — the same workflow as before, now as a flashcard answer.
  Good lengthens the interval; Forgot (Again) sends the word back through relearning. The review
  screen will offer all four ratings; these two are what a table row needs. */
  async function handleAnswerSelected(rating: FlashcardRating) {
    const user = auth.currentUser;
    if (!user) return;

    const now = new Date();
    const context = createSchedulingContext(data.deckConfig, now, DEFAULT_ROLLOVER_HOUR);
    const answers = selectedWords
      .map((row) => data.cardsByNoteId.get(row.id))
      .filter((card): card is FlashcardCard => card !== undefined)
      .map((card) => answerCard(card, rating, context));

    await saveFlashcardChanges(user.uid, {
      cards: answers.map((answer) => answer.card),
      reviewLogEntries: answers.map((answer) => answer.reviewLogEntry),
    });

    const cardsByNoteId = new Map(data.cardsByNoteId);

    for (const { card } of answers) {
      cardsByNoteId.set(card.noteId, card);
    }

    publish({ ...data, cardsByNoteId });
    dispatch({ type: "CLEAR_ROW_SELECTION" });
  }

  async function handleDeleteWords(wordsToDelete: VocabWordRow[]) {
    const user = auth.currentUser;
    if (!user) return;

    const noteIds = wordsToDelete.map((word) => word.id);

    await saveFlashcardChanges(user.uid, {
      deletedCardIds: noteIds.map((noteId) => getVocabularyCardId(noteId)),
      deletedNoteIds: noteIds,
    });

    const notesById = new Map(data.notesById);
    const cardsByNoteId = new Map(data.cardsByNoteId);

    for (const noteId of noteIds) {
      notesById.delete(noteId);
      cardsByNoteId.delete(noteId);
    }

    publish({ ...data, cardsByNoteId, notesById });
    dispatch({ type: "CLEAR_ROW_SELECTION" });
    setIsDeleteModalOpen(false);
  }

  async function handleModifyWord(noteId: string, values: VocabularyEntryValues) {
    const user = auth.currentUser;
    const existing = data.notesById.get(noteId);
    if (!user || !existing) return;

    const updatedNote: FlashcardNote = {
      ...existing,
      fields: buildVocabularyNote(noteId, values, existing.createdAt, existing.modifiedAt).fields,
      modifiedAt: new Date(),
    };

    await saveFlashcardChanges(user.uid, { notes: [updatedNote] });

    publish({ ...data, notesById: new Map(data.notesById).set(noteId, updatedNote) });

    dispatch({ type: "CLEAR_ROW_SELECTION" });
    setIsModifyModalOpen(false);
  }

  async function handleConvertLegacyWords() {
    const user = auth.currentUser;
    if (!user || legacyWords.length === 0) return;

    const isConfirmed = await confirm({
      title: "Convert vocabulary to flashcards?",
      message: (
        <>
          <p>
            {legacyWords.length} words will become flashcards. Words reviewed in the last two
            months stay scheduled for when their review would have expired; every other word
            starts as a new card.
          </p>
          <p>Your original vocabulary list is not changed or deleted.</p>
        </>
      ),
      confirmLabel: "Convert",
    });

    if (!isConfirmed) return;

    setIsMigrating(true);

    try {
      const migration = buildLegacyVocabularyMigration(
        legacyWords,
        data.deckConfig,
        new Date(),
        DEFAULT_ROLLOVER_HOUR
      );

      await saveFlashcardChanges(user.uid, {
        cards: migration.cards,
        notes: migration.notes,
        reviewLogEntries: migration.reviewLogEntries,
      });
      await loadVocabulary();
    } catch (error) {
      console.error("Failed to convert vocabulary:", error);
      dispatch({ type: "SET_ERROR", payload: "Failed to convert vocabulary words." });
    } finally {
      setIsMigrating(false);
    }
  }

  function handleRefresh() {
    dispatch({ type: "SET_SEARCH", payload: "" });
    dispatch({ type: "CLEAR_ROW_SELECTION" });

    loadVocabulary(true).catch((error) => {
      console.error("Failed to refresh vocabulary:", error);
    });
  }

  function handleToggleColumn(key: keyof VocabWordRow) {
    dispatch({ type: "TOGGLE_COLUMN_VISIBILITY", payload: key });
  }

  function handleResetColumns() {
    dispatch({ type: "RESET_COLUMNS" });
  }

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>{pageTitle}</h1>
        <p className={`muted-text ${styles.description}`}>
          Browse your Korean vocabulary list.
        </p>

        {legacyWords.length > 0 && (
          <div className={styles.migrationBanner}>
            <p>
              Your {legacyWords.length} vocabulary words are still in the old list. Convert them
              to flashcards to schedule reviews with FSRS.
            </p>
            <button
              type="button"
              className={styles.migrationButton}
              disabled={isMigrating}
              onClick={() => {
                handleConvertLegacyWords().catch((error) =>
                  console.error("Failed to convert vocabulary:", error)
                );
              }}
            >
              {isMigrating ? "Converting…" : "Convert to Flashcards"}
            </button>
          </div>
        )}

        <div className={styles.toolbar}>
          <SearchBar
            value={state.search}
            onChange={(value) =>
              dispatch({ type: "SET_SEARCH", payload: value })
            }
            placeholder="Search Vocabulary Table"
            label="Table Search"
            className={styles.searchBarOverride}
          />

          <SecondaryHeader
            title="Table Controls"
            actions={[
              {
                label: "Add Vocabulary",
                onClick: () => setIsAddModalOpen(true),
                disabled: data.notetype === null || legacyWords.length > 0,
              },
              {
                label: "Delete Vocabulary",
                onClick: () => setIsDeleteModalOpen(true),
                disabled: state.selectedRowIds.length === 0,
              },
              {
                label: "Modify Vocabulary",
                onClick: () => setIsModifyModalOpen(true),
                disabled: state.selectedRowIds.length !== 1,
              },
              {
                label: "Mark Reviewed",
                onClick: () => {
                  handleAnswerSelected(3).catch((error) =>
                    console.error("Failed to mark words reviewed:", error)
                  );
                },
                disabled: state.selectedRowIds.length === 0,
              },
              {
                label: "Forgot",
                onClick: () => {
                  handleAnswerSelected(1).catch((error) =>
                    console.error("Failed to mark words forgotten:", error)
                  );
                },
                disabled: state.selectedRowIds.length === 0,
              },
              {
                label: "Column Settings",
                onClick: () => setIsColumnSettingsOpen(true),
              },
              {
                label: "Refresh",
                onClick: handleRefresh,
              },
            ]}
          />
        </div>

        <AddVocabularyModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={(values) => {
            handleAddWord(values).catch((error) =>
              console.error("Failed to add vocabulary word:", error)
            );
          }}
        />

        <DeleteVocabularyModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onSubmit={(wordsToDelete) => {
            handleDeleteWords(wordsToDelete).catch((error) =>
              console.error("Failed to delete vocabulary words:", error)
            );
          }}
          wordsToDelete={selectedWords}
        />

        <ModifyVocabularyModal
          isOpen={isModifyModalOpen}
          onClose={() => setIsModifyModalOpen(false)}
          onSubmit={(noteId, values) => {
            handleModifyWord(noteId, values).catch((error) =>
              console.error("Failed to modify vocabulary word:", error)
            );
          }}
          wordToEdit={selectedWord}
        />

        <ColumnSettingsModal
          isOpen={isColumnSettingsOpen}
          onClose={() => setIsColumnSettingsOpen(false)}
          columns={state.columns}
          onToggleColumn={handleToggleColumn}
          onResetColumns={handleResetColumns}
        />

        <p className={styles.selectionHint}>
          Double-click a row to select it. Selected:{" "}
          {state.selectedRowIds.length}
        </p>

        {state.loading && <p className={styles.statusMessage}>Loading...</p>}
        {state.error && <p className={styles.errorMessage}>{state.error}</p>}

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <VocabularyPageTableHeaders
              visibleColumns={visibleColumns}
              sortKey={state.sortKey}
              sortDirection={state.sortDirection}
              onSort={(key) => dispatch({ type: "SET_SORT", payload: key })}
            />
            <VocabularyPageTableRows
              words={filteredWords}
              visibleColumns={visibleColumns}
              selectedRowIds={state.selectedRowIds}
              onToggleRowSelection={(rowId) =>
                dispatch({ type: "TOGGLE_ROW_SELECTION", payload: rowId })
              }
            />
          </table>
        </div>
      </div>
    </main>
  );
}
