import type { VocabWordRow } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";

export type SortDirection = "asc" | "desc";

export type SortableVocabularyKey =
  | "id"
  | "korean"
  | "english"
  | "needsReview"
  | "lastReviewed"
  | "lastModified"
  | "due"
  | "cardState";

export type VocabularyPageState = {
  vocabulary: VocabWordRow[];
  columns: Column<VocabWordRow>[];
  search: string;
  loading: boolean;
  error: string | null;
  selectedRowIds: string[];
  sortKey: SortableVocabularyKey | null;
  sortDirection: SortDirection;
};

export type VocabularyAction =
  | { type: "SET_VOCABULARY"; payload: VocabWordRow[] }
  | { type: "SET_COLUMNS"; payload: Column<VocabWordRow>[] }
  | { type: "TOGGLE_COLUMN_VISIBILITY"; payload: keyof VocabWordRow }
  | { type: "RESET_COLUMNS" }
  | { type: "REFRESH_VOCABULARY"; payload: VocabWordRow[] }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "TOGGLE_ROW_SELECTION"; payload: string }
  | { type: "CLEAR_ROW_SELECTION" }
  | { type: "SET_SORT"; payload: SortableVocabularyKey };
