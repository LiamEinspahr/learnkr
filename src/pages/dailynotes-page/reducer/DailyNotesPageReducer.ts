import type { DailyNote } from "../DailyNotesPage";
import type { DailyNotesAction, DailyNotesState } from "./DailyNotesPageState";

function sortDailyNotes(notes: DailyNote[]) {
  return [...notes].sort(
    (a, b) => b.lastModified.getTime() - a.lastModified.getTime()
  );
}

export const initialDailyNotesState: DailyNotesState = {
  notes: [],
  search: "",
  selectedNoteId: null,
  isEditorOpen: false,
  noteToEdit: null,
  noteToView: null,
  loading: false,
};

export function dailyNotesReducer(
  state: DailyNotesState,
  action: DailyNotesAction
): DailyNotesState {
  switch (action.type) {
    case "SET_NOTES":
      return {
        ...state,
        notes: sortDailyNotes(action.payload),
      };

    case "SAVE_NOTE": {
      const exists = state.notes.some((note) => note.id === action.payload.id);
      const notes = exists
        ? state.notes.map((note) =>
            note.id === action.payload.id ? action.payload : note
          )
        : [action.payload, ...state.notes];

      return {
        ...state,
        notes: sortDailyNotes(notes),
        selectedNoteId: action.payload.id,
        isEditorOpen: false,
        noteToEdit: null,
      };
    }

    case "DELETE_SELECTED_NOTE":
      return {
        ...state,
        notes: state.notes.filter((note) => note.id !== state.selectedNoteId),
        noteToView:
          state.noteToView?.id === state.selectedNoteId
            ? null
            : state.noteToView,
        selectedNoteId: null,
      };

    case "SET_SEARCH":
      return {
        ...state,
        search: action.payload,
      };

    case "SET_LOADING":
      return {
        ...state,
        loading: action.payload,
      };

    case "TOGGLE_NOTE_SELECTION":
      return {
        ...state,
        selectedNoteId:
          state.selectedNoteId === action.payload ? null : action.payload,
      };

    case "OPEN_ADD_EDITOR":
      return {
        ...state,
        noteToEdit: null,
        isEditorOpen: true,
      };

    case "OPEN_MODIFY_EDITOR":
      return {
        ...state,
        noteToEdit: action.payload,
        isEditorOpen: true,
      };

    case "CLOSE_EDITOR":
      return {
        ...state,
        isEditorOpen: false,
        noteToEdit: null,
      };

    case "OPEN_VIEW_MODAL":
      return {
        ...state,
        noteToView: action.payload,
      };

    case "CLOSE_VIEW_MODAL":
      return {
        ...state,
        noteToView: null,
      };

    default:
      return state;
  }
}
