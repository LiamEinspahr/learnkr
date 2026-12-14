import { useEffect, useMemo, useReducer } from "react";
import { auth } from "../../lib/firebase";
import {
  deleteDailyNote,
  fetchDailyNotes,
  saveDailyNote,
  updateDailyNote,
} from "../../services/dailyNotesService";
import SearchBar from "../../components/search-bar/SearchBar";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import DailyNoteCard from "./ui/daily-note-card/DailyNoteCard";
import DailyNoteEditor from "./ui/daily-note-editor/DailyNoteEditor";
import DailyNoteViewModal from "./ui/daily-note-view-modal/DailyNoteViewModal";
import {
  dailyNotesReducer,
  initialDailyNotesState,
} from "./reducer/DailyNotesPageReducer";
import styles from "./DailyNotesPage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

export type DailyNote = {
  id: number;
  title: string;
  contentHtml: string;
  contentText: string;
  tags: string[];
  createdAt: Date;
  lastModified: Date;
};

export default function DailyNotesPage() {
  const pageTitle = usePageTitle("dailynotes");
  const [state, dispatch] = useReducer(
    dailyNotesReducer,
    initialDailyNotesState
  );

  const selectedNote =
    state.notes.find((note) => note.id === state.selectedNoteId) ?? null;

  useEffect(() => {
    async function loadNotes() {
      const user = auth.currentUser;
      if (!user) return;

      dispatch({ type: "SET_LOADING", payload: true });

      try {
        const fetchedNotes = await fetchDailyNotes(user.uid);

        dispatch({ type: "SET_NOTES", payload: fetchedNotes });
      } catch (error) {
        console.error("Failed to load daily notes:", error);
      } finally {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    }

    loadNotes();
  }, []);

  const filteredNotes = useMemo(() => {
    const normalizedSearch = state.search.trim().toLowerCase();

    if (!normalizedSearch) {
      return state.notes;
    }

    return state.notes.filter((note) => {
      const tags = note.tags.join(" ").toLowerCase();

      return (
        note.title.toLowerCase().includes(normalizedSearch) ||
        note.contentText.toLowerCase().includes(normalizedSearch) ||
        tags.includes(normalizedSearch)
      );
    });
  }, [state.notes, state.search]);

  function handleAddNote() {
    dispatch({ type: "OPEN_ADD_EDITOR" });
  }

  function handleModifyNote() {
    if (!selectedNote) return;

    dispatch({ type: "OPEN_MODIFY_EDITOR", payload: selectedNote });
  }

  async function handleDeleteNote() {
    const user = auth.currentUser;
    if (!user || state.selectedNoteId === null) return;

    await deleteDailyNote(user.uid, state.selectedNoteId);

    dispatch({ type: "DELETE_SELECTED_NOTE" });
  }

  async function handleSaveNote(note: DailyNote) {
    const user = auth.currentUser;
    if (!user) return;

    const exists = state.notes.some((item) => item.id === note.id);

    if (exists) {
      await updateDailyNote(user.uid, note);
    } else {
      await saveDailyNote(user.uid, note);
    }

    dispatch({ type: "SAVE_NOTE", payload: note });
  }

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>{pageTitle}</h1>
        <p className={`muted-text ${styles.description}`}>
          Write, style, search, and review your Korean study notes.
        </p>

        <div className={styles.toolbar}>
          <SearchBar
            value={state.search}
            onChange={(value) =>
              dispatch({ type: "SET_SEARCH", payload: value })
            }
            placeholder="Search daily notes..."
            label="Daily Notes Search"
            className={styles.searchBarOverride}
          />

          <div className={styles.toolbarActions}>
            <SecondaryHeader
              title="Daily Notes Controls"
              actions={[
                {
                  label: "Add Daily Note +",
                  onClick: handleAddNote,
                },
                {
                  label: "Delete Note",
                  onClick: () => {
                    handleDeleteNote().catch((error) =>
                      console.error("Failed to delete daily note:", error)
                    );
                  },
                  disabled: state.selectedNoteId === null,
                },
                {
                  label: "Modify Note",
                  onClick: handleModifyNote,
                  disabled: state.selectedNoteId === null,
                },
              ]}
            />
          </div>
        </div>
      </div>

      {state.loading && (
        <p className={styles.statusMessage}>Loading daily notes...</p>
      )}

      {state.isEditorOpen && (
        <DailyNoteEditor
          noteToEdit={state.noteToEdit}
          onCancel={() => {
            dispatch({ type: "CLOSE_EDITOR" });
          }}
          onSave={(note) => {
            handleSaveNote(note).catch((error) =>
              console.error("Failed to save daily note:", error)
            );
          }}
        />
      )}

      <DailyNoteViewModal
        note={state.noteToView}
        isOpen={state.noteToView !== null}
        onClose={() => dispatch({ type: "CLOSE_VIEW_MODAL" })}
      />

      <div className={styles.notesGrid}>
        {filteredNotes.map((note) => (
          <DailyNoteCard
            key={note.id}
            note={note}
            isSelected={state.selectedNoteId === note.id}
            onSelect={() =>
              dispatch({ type: "TOGGLE_NOTE_SELECTION", payload: note.id })
            }
            onOpenView={() =>
              dispatch({ type: "OPEN_VIEW_MODAL", payload: note })
            }
          />
        ))}
      </div>
    </main>
  );
}
