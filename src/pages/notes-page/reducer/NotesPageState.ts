import type { Note } from "../../../types/notes/Note";
import type { NoteType } from "../../../types/notes/NoteType";

export type NotesState = {
  notes: Note[];
  search: string;
  selectedType: NoteType | "all";
  selectedNoteIds: number[];
  detailNote: Note | null;
  modifyNote: Note | null;
  isDetailModalOpen: boolean;
  isAddModalOpen: boolean;
  isModifyModalOpen: boolean;
  isDeleteModalOpen: boolean;
};

export type NotesAction =
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_SELECTED_TYPE"; payload: NoteType | "all" }
  | { type: "TOGGLE_NOTE_SELECTION"; payload: number }
  | { type: "CLEAR_NOTE_SELECTION" }
  | { type: "OPEN_DETAIL_MODAL"; payload: Note }
  | { type: "CLOSE_DETAIL_MODAL" }
  | { type: "OPEN_ADD_MODAL" }
  | { type: "CLOSE_ADD_MODAL" }
  | { type: "OPEN_MODIFY_MODAL"; payload: Note }
  | { type: "CLOSE_MODIFY_MODAL" }
  | { type: "OPEN_DELETE_MODAL" }
  | { type: "CLOSE_DELETE_MODAL" }
  | { type: "SET_NOTES"; payload: Note[] }
  | { type: "ADD_NOTE"; payload: Note }
  | { type: "UPDATE_NOTE"; payload: Note }
  | { type: "DELETE_SELECTED_NOTES" };