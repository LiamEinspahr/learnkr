import type { VocabWord } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";

export type SortDirection = "asc" | "desc";

export type SortableVocabularyKey =
  | "id"
  | "korean"
  | "english"
  | "level"
  | "needsReview"
  | "lastReviewed"
  | "lastModified";

export type VocabularyPageState = {
  vocabulary: VocabWord[];
  columns: Column<VocabWord>[];
  search: string;
  selectedLevel: string;
  loading: boolean;
  error: string | null;
  selectedRowIds: number[];
  sortKey: SortableVocabularyKey | null;
  sortDirection: SortDirection;
};

export type VocabularyAction =
  | { type: "SET_VOCABULARY"; payload: VocabWord[] }
  | { type: "SET_COLUMNS"; payload: Column<VocabWord>[] }
  | { type: "TOGGLE_COLUMN_VISIBILITY"; payload: keyof VocabWord }
  | { type: "RESET_COLUMNS" }
  | { type: "REFRESH_VOCABULARY"; payload: VocabWord[] }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_SELECTED_LEVEL"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "TOGGLE_ROW_SELECTION"; payload: number }
  | { type: "CLEAR_ROW_SELECTION" }
  | { type: "SET_SORT"; payload: SortableVocabularyKey };