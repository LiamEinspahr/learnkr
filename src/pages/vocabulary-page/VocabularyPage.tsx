import { useEffect, useMemo, useReducer, useState } from "react";
import { auth } from "../../lib/firebase";
import {
  deleteVocabularyWords,
  fetchVocabularyWords,
  saveVocabularyWord,
  updateVocabularyWord,
} from "../../services/vocabularyService";
import type { VocabWord } from "../../types/VocabWord";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import SearchBar from "../../components/search-bar/SearchBar";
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

export default function VocabularyPage() {
  const [state, dispatch] = useReducer(
    vocabularyReducer,
    initialVocabularyState
  );

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isModifyModalOpen, setIsModifyModalOpen] = useState(false);
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);

  async function loadVocabulary() {
    const user = auth.currentUser;
    if (!user) return;

    dispatch({ type: "SET_LOADING", payload: true });

    try {
      const words = await fetchVocabularyWords(user.uid);
      dispatch({ type: "SET_VOCABULARY", payload: words });
    } catch (error) {
      console.error("Failed to load vocabulary:", error);
      dispatch({
        type: "SET_ERROR",
        payload: "Failed to load vocabulary words.",
      });
    }
  }

  useEffect(() => {
    loadVocabulary().catch((error) => {
      console.error("Failed to load vocabulary:", error);
    });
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

    const filtered = state.vocabulary.filter((word) => {
      const matchesSearch =
        normalizedSearch === "" ||
        word.korean.toLowerCase().includes(normalizedSearch) ||
        word.english.toLowerCase().includes(normalizedSearch);

      const matchesLevel =
        state.selectedLevel === "all" || word.level === state.selectedLevel;

      return matchesSearch && matchesLevel;
    });

    if (!state.sortKey) {
      return filtered;
    }

    const sorted = [...filtered].sort((a, b) => {
      const aValue = a[state.sortKey!];
      const bValue = b[state.sortKey!];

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
    state.selectedLevel,
    state.sortKey,
    state.sortDirection,
  ]);

  async function handleAddWord(newWord: VocabWord) {
    const user = auth.currentUser;
    if (!user) return;

    await saveVocabularyWord(user.uid, newWord);

    dispatch({
      type: "SET_VOCABULARY",
      payload: [...state.vocabulary, newWord],
    });

    setIsAddModalOpen(false);
  }

  async function handleDeleteWords(wordsToDelete: VocabWord[]) {
    const user = auth.currentUser;
    if (!user) return;

    const idsToDelete = wordsToDelete.map((word) => word.id);

    await deleteVocabularyWords(user.uid, idsToDelete);

    const idsToDeleteSet = new Set(idsToDelete);

    dispatch({
      type: "SET_VOCABULARY",
      payload: state.vocabulary.filter(
        (word) => !idsToDeleteSet.has(word.id)
      ),
    });

    dispatch({ type: "CLEAR_ROW_SELECTION" });
    setIsDeleteModalOpen(false);
  }

  async function handleModifyWord(updatedWord: VocabWord) {
    const user = auth.currentUser;
    if (!user) return;

    await updateVocabularyWord(user.uid, updatedWord);

    dispatch({
      type: "SET_VOCABULARY",
      payload: state.vocabulary.map((word) =>
        word.id === updatedWord.id ? updatedWord : word
      ),
    });

    dispatch({ type: "CLEAR_ROW_SELECTION" });
    setIsModifyModalOpen(false);
  }

  function handleRefresh() {
    dispatch({ type: "SET_SEARCH", payload: "" });
    dispatch({ type: "CLEAR_ROW_SELECTION" });

    loadVocabulary().catch((error) => {
      console.error("Failed to refresh vocabulary:", error);
    });
  }

  function handleToggleColumn(key: keyof VocabWord) {
    dispatch({ type: "TOGGLE_COLUMN_VISIBILITY", payload: key });
  }

  function handleResetColumns() {
    dispatch({ type: "RESET_COLUMNS" });
  }

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>Vocabulary</h1>
        <p className={`muted-text ${styles.description}`}>
          Browse your Korean vocabulary list.
        </p>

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
          onSubmit={(newWord) => {
            handleAddWord(newWord).catch((error) =>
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
          onSubmit={(updatedWord) => {
            handleModifyWord(updatedWord).catch((error) =>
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