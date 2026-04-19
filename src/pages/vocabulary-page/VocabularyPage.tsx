import { useEffect, useMemo, useReducer, useState } from "react";
import type { VocabWord } from "../../types/VocabWord";
import type { Column } from "../../types/Column";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import SearchBar from "../../components/search-bar/SearchBar";
import styles from "./VocabularyPage.module.css";
import {
  initialVocabularyState,
  vocabularyReducer,
} from "./reducer/VocabularyPageReducer"
import { testVocabWords }  from "./data/testdata"
import VocabularyPageTableHeaders from "./ui/VocabularyPageTableHeaders";
import VocabularyPageTableRows from "./ui/VocabularyPageTableRows";
import { HeaderColumns } from "./data/VocabularyPageTableColumns";
import AddVocabularyModal from "../vocabulary-page/ui/add-vocabulary-modal/AddVocabularyModal"


export default function VocabularyPage() {
  const [state, dispatch] = useReducer(
    vocabularyReducer,
    initialVocabularyState
  );

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  function handleAddWord(newWord: VocabWord) {
  dispatch({
    type: "SET_VOCABULARY",
    payload: [...state.vocabulary, newWord],
  });
}

  useEffect(() => {
    dispatch({ type: "SET_LOADING", payload: true });

    try {
      dispatch({ type: "SET_VOCABULARY", payload: testVocabWords });
    } catch {
      dispatch({
        type: "SET_ERROR",
        payload: "Failed to load vocabulary words.",
      });
    }
  }, []);

  const visibleColumns = useMemo(
    () => HeaderColumns.filter((col) => col.isVisible),
    []
  );

  const filteredWords = useMemo(() => {
    const normalizedSearch = state.search.trim().toLowerCase();

    return state.vocabulary.filter((word) => {
      const matchesSearch =
        normalizedSearch === "" ||
        word.korean.toLowerCase().includes(normalizedSearch) ||
        word.english.toLowerCase().includes(normalizedSearch);

      const matchesLevel =
        state.selectedLevel === "all" || word.level === state.selectedLevel;

      return matchesSearch && matchesLevel;
    });
  }, [state.vocabulary, state.search, state.selectedLevel]);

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
                onClick: () => console.log("Delete word"),
                disabled: state.selectedRowIds.length === 0,
              },
              {
                label: "Modify Vocabulary",
                onClick: () => console.log("Modify word"),
                disabled: state.selectedRowIds.length !== 1,
              },
              {
                label: "Sort",
                onClick: () => console.log("Sort clicked"),
              },
              {
                label: "Refresh",
                onClick: () => console.log("Refresh clicked"),
              },
            ]}
          />
        </div>

        <AddVocabularyModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={handleAddWord}
        />

        <p className={styles.selectionHint}>
          Double-click a row to select it. Selected: {state.selectedRowIds.length}
        </p>

        {state.loading && <p className={styles.statusMessage}>Loading...</p>}
        {state.error && <p className={styles.errorMessage}>{state.error}</p>}

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <VocabularyPageTableHeaders visibleColumns={visibleColumns} />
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