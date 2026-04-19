import type { VocabWord } from "../../../types/VocabWord";

export type VocabularyState = {
  vocabulary: VocabWord[];
  search: string;
  selectedLevel: string;
  loading: boolean;
  error: string | null;
  selectedRowIds: number[];
};

export type VocabularyAction =
  | { type: "SET_VOCABULARY"; payload: VocabWord[] }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_SELECTED_LEVEL"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "TOGGLE_ROW_SELECTION"; payload: number }
  | { type: "CLEAR_ROW_SELECTION" };