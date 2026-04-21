import type { VocabularyAction, VocabularyPageState } from "./VocabularyPageTypes";
import { HeaderColumns } from "../data/VocabularyPageTableColumns";

export const initialVocabularyState: VocabularyPageState = {
  vocabulary: [],
  columns: HeaderColumns.map((column) => ({ ...column })),
  search: "",
  selectedLevel: "all",
  loading: false,
  error: null,
  selectedRowIds: [],
  sortKey: null,
  sortDirection: "asc",
};

export function vocabularyReducer(
  state: VocabularyPageState,
  action: VocabularyAction
): VocabularyPageState {
  switch (action.type) {
    case "SET_VOCABULARY":
      return {
        ...state,
        vocabulary: action.payload,
        loading: false,
        error: null,
      };

    case "SET_COLUMNS":
      return {
        ...state,
        columns: action.payload,
      };

    case "TOGGLE_COLUMN_VISIBILITY":
      return {
        ...state,
        columns: state.columns.map((column) =>
          column.key === action.payload
            ? { ...column, isVisible: !column.isVisible }
            : column
        ),
      };

    case "RESET_COLUMNS":
      return {
        ...state,
        columns: HeaderColumns.map((column) => ({ ...column })),
      };

    case "REFRESH_VOCABULARY":
      return {
        ...state,
        vocabulary: action.payload,
        loading: false,
        error: null,
        selectedRowIds: [],
      };

    case "SET_SEARCH":
      return {
        ...state,
        search: action.payload,
      };

    case "SET_SELECTED_LEVEL":
      return {
        ...state,
        selectedLevel: action.payload,
      };

    case "SET_LOADING":
      return {
        ...state,
        loading: action.payload,
      };

    case "SET_ERROR":
      return {
        ...state,
        error: action.payload,
        loading: false,
      };

    case "TOGGLE_ROW_SELECTION": {
      const isSelected = state.selectedRowIds.includes(action.payload);

      return {
        ...state,
        selectedRowIds: isSelected
          ? state.selectedRowIds.filter((id) => id !== action.payload)
          : [...state.selectedRowIds, action.payload],
      };
    }

    case "CLEAR_ROW_SELECTION":
      return {
        ...state,
        selectedRowIds: [],
      };

    case "SET_SORT": {
      if (state.sortKey === action.payload) {
        return {
          ...state,
          sortDirection: state.sortDirection === "asc" ? "desc" : "asc",
        };
      }

      return {
        ...state,
        sortKey: action.payload,
        sortDirection: "asc",
      };
    }

    default:
      return state;
  }
}