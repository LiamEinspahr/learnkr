import type { DailyNote } from "../DailyNotesPage";

export type DailyNotesState = {
  notes: DailyNote[];
  search: string;
  selectedNoteId: number | null;
  isEditorOpen: boolean;
  noteToEdit: DailyNote | null;
  noteToView: DailyNote | null;
  loading: boolean;
};

export type DailyNotesAction =
  | { type: "SET_NOTES"; payload: DailyNote[] }
  | { type: "SAVE_NOTE"; payload: DailyNote }
  | { type: "DELETE_SELECTED_NOTE" }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "TOGGLE_NOTE_SELECTION"; payload: number }
  | { type: "OPEN_ADD_EDITOR" }
  | { type: "OPEN_MODIFY_EDITOR"; payload: DailyNote }
  | { type: "CLOSE_EDITOR" }
  | { type: "OPEN_VIEW_MODAL"; payload: DailyNote }
  | { type: "CLOSE_VIEW_MODAL" };
