import type { NotesAction, NotesState } from "./NotesPageState";
import { testNotes } from "../data/testNotes";

export const initialNotesState: NotesState = {
  notes: testNotes,
  search: "",
  selectedType: "all",
  selectedNoteIds: [],
  detailNote: null,
  modifyNote: null,
  isDetailModalOpen: false,
  isAddModalOpen: false,
  isModifyModalOpen: false,
  isDeleteModalOpen: false,
};

export function notesReducer(
  state: NotesState,
  action: NotesAction
): NotesState {
  switch (action.type) {
    case "SET_NOTES":
      return {
        ...state,
        notes: action.payload,
      };

    case "ADD_NOTE":
      return {
        ...state,
        notes: [...state.notes, action.payload],
        isAddModalOpen: false,
      };

    case "UPDATE_NOTE":
      return {
        ...state,
        notes: state.notes.map((note) =>
          note.id === action.payload.id ? action.payload : note
        ),
        modifyNote: null,
        isModifyModalOpen: false,
        selectedNoteIds: [],
      };

    case "DELETE_SELECTED_NOTES":
      return {
        ...state,
        notes: state.notes.filter(
          (note) => !state.selectedNoteIds.includes(note.id)
        ),
        selectedNoteIds: [],
        isDeleteModalOpen: false,
      };

    case "SET_SEARCH":
      return {
        ...state,
        search: action.payload,
      };

    case "SET_SELECTED_TYPE":
      return {
        ...state,
        selectedType: action.payload,
      };

    case "TOGGLE_NOTE_SELECTION": {
      const alreadySelected = state.selectedNoteIds.includes(action.payload);

      return {
        ...state,
        selectedNoteIds: alreadySelected
          ? state.selectedNoteIds.filter((id) => id !== action.payload)
          : [...state.selectedNoteIds, action.payload],
      };
    }

    case "CLEAR_NOTE_SELECTION":
      return {
        ...state,
        selectedNoteIds: [],
      };

    case "OPEN_DETAIL_MODAL":
      return {
        ...state,
        detailNote: action.payload,
        isDetailModalOpen: true,
      };

    case "CLOSE_DETAIL_MODAL":
      return {
        ...state,
        detailNote: null,
        isDetailModalOpen: false,
      };

    case "OPEN_ADD_MODAL":
      return {
        ...state,
        isAddModalOpen: true,
      };

    case "CLOSE_ADD_MODAL":
      return {
        ...state,
        isAddModalOpen: false,
      };

    case "OPEN_MODIFY_MODAL":
      return {
        ...state,
        modifyNote: action.payload,
        isModifyModalOpen: true,
      };

    case "CLOSE_MODIFY_MODAL":
      return {
        ...state,
        modifyNote: null,
        isModifyModalOpen: false,
      };

    case "OPEN_DELETE_MODAL":
      return {
        ...state,
        isDeleteModalOpen: true,
      };

    case "CLOSE_DELETE_MODAL":
      return {
        ...state,
        isDeleteModalOpen: false,
      };

    default:
      return state;
  }
}