import type { VocabWord } from "../../types/VocabWord";

export type VocabularyState = {
  words: VocabWord[];
  search: string;
  selectedLevel: string;
  loading: boolean;
  error: string | null;
};

export type VocabularyAction =
  | { type: "SET_WORDS"; payload: VocabWord[] }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_SELECTED_LEVEL"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null };