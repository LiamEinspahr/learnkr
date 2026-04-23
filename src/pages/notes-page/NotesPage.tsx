import { useMemo, useReducer } from "react";
import { initialNotesState, notesReducer } from "./reducer/NotesPageReducer";
import type { Note } from "../../types/notes/Note";
import type { NoteType } from "../../types/notes/NoteType";
import styles from "./NotesPage.module.css";
import SearchBar from "../../components/search-bar/SearchBar";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import NoteCard from "./ui/note-card/NoteCard";
import NoteDetailModal from "./ui/note-detail-modal/NoteDetailModal";
import AddNoteModal from "./ui/add-note-modal/AddNoteModal";
import DeleteNoteModal from "./ui/delete-note-modal/DeleteNoteModal";
import ModifyNoteModal from "./ui/modify-note-modal/ModifyNoteModal";

function getNoteDisplayText(note: Note): string {
  switch (note.type) {
    case "abbreviation":
      return note.text ?? "";
    case "conjugation":
      return note.text ?? "";
    case "idiom":
      return note.text ?? "";
    case "particle":
      return note.particle ?? "";
    case "vernacular":
      return note.text ?? "";
    case "syntax":
      return note.structure ?? "";
    default:
      return "";
  }
}

export default function NotesPage() {
  const [state, dispatch] = useReducer(notesReducer, initialNotesState);

  function handleSelectNote(note: Note) {
    dispatch({ type: "TOGGLE_NOTE_SELECTION", payload: note.id });
  }

  function handleOpenNote(note: Note) {
    dispatch({ type: "OPEN_DETAIL_MODAL", payload: note });
  }

  function handleCloseDetailModal() {
    dispatch({ type: "CLOSE_DETAIL_MODAL" });
  }

  function handleAddNote(note: Note) {
    dispatch({ type: "ADD_NOTE", payload: note });
  }

  function handleUpdateNote(note: Note) {
    dispatch({ type: "UPDATE_NOTE", payload: note });
  }

  function handleDeleteSelectedNotes() {
    dispatch({ type: "DELETE_SELECTED_NOTES" });
  }

  const filteredNotes = useMemo(() => {
    const normalizedSearch = state.search.trim().toLowerCase();

    let result = state.notes;

    // 🔴 TYPE FILTER
    if (state.selectedType !== "all") {
      result = result.filter((note) => note.type === state.selectedType);
    }

    // 🔍 SEARCH FILTER
    if (normalizedSearch === "") {
      return result;
    }

    return result.filter((note) => {
      const displayText = (getNoteDisplayText(note) ?? "").toLowerCase();
      const meaning = (note.meaning ?? "").toLowerCase();
      const tags = Array.isArray(note.tags)
        ? note.tags.join(" ").toLowerCase()
        : "";

      return (
        displayText.includes(normalizedSearch) ||
        meaning.includes(normalizedSearch) ||
        tags.includes(normalizedSearch)
      );
    });
  }, [state.notes, state.search, state.selectedType]);

  const selectedNotes = state.notes.filter((note) =>
    state.selectedNoteIds.includes(note.id)
  );

  const selectedNote =
    state.selectedNoteIds.length === 1
      ? state.notes.find((n) => n.id === state.selectedNoteIds[0]) ?? null
      : null;

  const noteTypes: (NoteType | "all")[] = [
    "all",
    "abbreviation",
    "conjugation",
    "idiom",
    "particle",
    "vernacular",
    "syntax",
  ];

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>Notes</h1>
        <p className={`muted-text ${styles.description}`}>
          Browse various notes about Korean.
        </p>

        <div className={styles.toolbar}>
          <SearchBar
            value={state.search}
            onChange={(value) =>
              dispatch({ type: "SET_SEARCH", payload: value })
            }
            placeholder="Search notes..."
            label="Notes Search"
            className={styles.searchBarOverride}
          />

          {/* ✅ FILTER ROW */}
          <div className={styles.filterRow}>
            {noteTypes.map((type) => (
              <button
                key={type}
                type="button"
                className={`${styles.filterButton} ${
                  state.selectedType === type ? styles.activeFilter : ""
                }`}
                onClick={() =>
                  dispatch({
                    type: "SET_SELECTED_TYPE",
                    payload: type,
                  })
                }
              >
                {type === "all"
                  ? "All"
                  : type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            ))}
          </div>

          <div className={styles.toolbarActions}>
            <SecondaryHeader
              title="Notes Controls"
              actions={[
                {
                  label: "Add Note +",
                  onClick: () => dispatch({ type: "OPEN_ADD_MODAL" }),
                },
                {
                  label: "Delete Note",
                  onClick: () => dispatch({ type: "OPEN_DELETE_MODAL" }),
                  disabled: state.selectedNoteIds.length === 0,
                },
                {
                  label: "Modify Note",
                  onClick: () =>
                    selectedNote &&
                    dispatch({
                      type: "OPEN_MODIFY_MODAL",
                      payload: selectedNote,
                    }),
                  disabled: state.selectedNoteIds.length !== 1,
                },
              ]}
            />
          </div>
        </div>
      </div>

      <div className={styles.notesGrid}>
        {filteredNotes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            isSelected={state.selectedNoteIds.includes(note.id)}
            onSelect={handleSelectNote}
            onOpen={handleOpenNote}
          />
        ))}
      </div>

      <NoteDetailModal
        isOpen={state.isDetailModalOpen}
        onClose={handleCloseDetailModal}
        note={state.detailNote}
      />

      <AddNoteModal
        isOpen={state.isAddModalOpen}
        onClose={() => dispatch({ type: "CLOSE_ADD_MODAL" })}
        onSubmit={handleAddNote}
      />

      <DeleteNoteModal
        isOpen={state.isDeleteModalOpen}
        onClose={() => dispatch({ type: "CLOSE_DELETE_MODAL" })}
        onSubmit={handleDeleteSelectedNotes}
        notesToDelete={selectedNotes}
      />

      <ModifyNoteModal
        isOpen={state.isModifyModalOpen}
        onClose={() => dispatch({ type: "CLOSE_MODIFY_MODAL" })}
        onSubmit={handleUpdateNote}
        noteToEdit={state.modifyNote}
      />
    </main>
  );
}