import { useEffect, useMemo, useReducer } from "react";
import type { VocabWord } from "../../types/VocabWord";
import type { Column } from "../../types/Column";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import SearchBar from "../../components/search-bar/SearchBar";
import styles from "./VocabularyPage.module.css";
import {
  initialVocabularyState,
  vocabularyReducer,
} from "./vocabularyPageReducer";

const columns: Column<VocabWord>[] = [
  { key: "id", label: "ID", isVisible: true },
  { key: "korean", label: "Korean", isVisible: true },
  { key: "english", label: "English", isVisible: true },
  { key: "honorificLevels", label: "Honorific Levels", isVisible: true },
  { key: "needsReview", label: "Needs Review?", isVisible: true },
  { key: "lastReviewed", label: "Last Reviewed", isVisible: true },
  { key: "lastModified", label: "Last Modified", isVisible: false },
  { key: "level", label: "Level", isVisible: true },
  { key: "nuance", label: "Nuance", isVisible: false },
  { key: "extraNotes", label: "Extra Notes", isVisible: false },
];

const testVocabWords: VocabWord[] = [
  {
    id: 1,
    korean: "안녕하세요",
    english: "hello",
    honorificLevels: ["polite"],
    needsReview: true,
    lastReviewed: new Date(),
    lastModified: new Date(),
    level: "1",
    nuance: ["greeting"],
    extraNotes: ["formal setting"],
  },
  {
    id: 2,
    korean: "잘 자",
    english: "good night",
    honorificLevels: ["casual"],
    needsReview: false,
    lastReviewed: new Date(),
    lastModified: new Date(),
    level: "1",
    nuance: ["greeting"],
    extraNotes: [],
  },
  {
    id: 3,
    korean: "좋은 꿈꿔요",
    english: "sweet dreams",
    honorificLevels: ["polite"],
    needsReview: true,
    lastReviewed: new Date(),
    lastModified: new Date(),
    level: "1",
    nuance: ["good night"],
    extraNotes: [],
  },
];

function renderCell(word: VocabWord, key: keyof VocabWord) {
  const value = word[key];

  if (key === "korean" && typeof value === "string") {
    return <span className={styles.koreanCell}>{value}</span>;
  }

  if (key === "needsReview" && typeof value === "boolean") {
    return (
      <span className={value ? styles.reviewTrue : styles.reviewFalse}>
        {value ? "review ✗" : "don't review ✓"}
      </span>
    );
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (value instanceof Date) {
    return value.toLocaleDateString();
  }

  if (typeof value === "boolean") {
    return value ? "✓" : "✗";
  }

  return String(value);
}

function VocabularyPageTableHeaders({
  visibleColumns,
}: {
  visibleColumns: Column<VocabWord>[];
}) {
  return (
    <thead>
      <tr className={styles.headerRow}>
        {visibleColumns.map((col) => (
          <th key={String(col.key)} className={styles.th}>
            {col.label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function VocabularyPageTableRows({
  words,
  visibleColumns,
  selectedRowIds,
  onToggleRowSelection,
}: {
  words: VocabWord[];
  visibleColumns: Column<VocabWord>[];
  selectedRowIds: number[];
  onToggleRowSelection: (rowId: number) => void;
}) {
  return (
    <tbody>
      {words.map((word) => {
        const isSelected = selectedRowIds.includes(word.id);

        return (
          <tr
            key={word.id}
            className={`${styles.row} ${isSelected ? styles.selectedRow : ""}`}
            onDoubleClick={() => onToggleRowSelection(word.id)}
            title="Double-click to select"
          >
            {visibleColumns.map((col) => (
              <td key={String(col.key)} className={styles.td}>
                {renderCell(word, col.key)}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}

export default function VocabularyPage() {
  const [state, dispatch] = useReducer(
    vocabularyReducer,
    initialVocabularyState
  );

  useEffect(() => {
    dispatch({ type: "SET_LOADING", payload: true });

    try {
      dispatch({ type: "SET_WORDS", payload: testVocabWords });
    } catch {
      dispatch({
        type: "SET_ERROR",
        payload: "Failed to load vocabulary words.",
      });
    }
  }, []);

  const visibleColumns = useMemo(
    () => columns.filter((col) => col.isVisible),
    []
  );

  const filteredWords = useMemo(() => {
    const normalizedSearch = state.search.trim().toLowerCase();

    return state.words.filter((word) => {
      const matchesSearch =
        normalizedSearch === "" ||
        word.korean.toLowerCase().includes(normalizedSearch) ||
        word.english.toLowerCase().includes(normalizedSearch);

      const matchesLevel =
        state.selectedLevel === "all" || word.level === state.selectedLevel;

      return matchesSearch && matchesLevel;
    });
  }, [state.words, state.search, state.selectedLevel]);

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
                onClick: () => console.log("Add word"),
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