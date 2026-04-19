import type { VocabularyAction, VocabularyState } from "./VocabularyPageTypes"

export const initialVocabularyState: VocabularyState = {
  vocabulary: [],
  search: "",
  selectedLevel: "all",
  loading: false,
  error: null,
  selectedRowIds: [],
};

export function vocabularyReducer(
  state: VocabularyState,
  action: VocabularyAction
): VocabularyState {
  switch (action.type) {
    case "SET_VOCABULARY":
      return { ...state, vocabulary: action.payload, loading: false, error: null };

    case "SET_SEARCH":
      return { ...state, search: action.payload };

    case "SET_SELECTED_LEVEL":
      return { ...state, selectedLevel: action.payload };

    case "SET_LOADING":
      return { ...state, loading: action.payload };

    case "SET_ERROR":
      return { ...state, error: action.payload, loading: false };

    case "TOGGLE_ROW_SELECTION": {
      const rowId = action.payload;
      const isSelected = state.selectedRowIds.includes(rowId);

      return {
        ...state,
        selectedRowIds: isSelected
          ? state.selectedRowIds.filter((id) => id !== rowId)
          : [...state.selectedRowIds, rowId],
      };
    }

    case "CLEAR_ROW_SELECTION":
      return { ...state, selectedRowIds: [] };

    default:
      return state;
  }
}