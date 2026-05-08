import { useEffect, useMemo, useState } from "react";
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
import styles from "./DailyNotesPage.module.css";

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
  const [notes, setNotes] = useState<DailyNote[]>([]);
  const [search, setSearch] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [noteToEdit, setNoteToEdit] = useState<DailyNote | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedNote = notes.find((note) => note.id === selectedNoteId) ?? null;

  useEffect(() => {
    async function loadNotes() {
      const user = auth.currentUser;
      if (!user) return;

      setLoading(true);

      try {
        const fetchedNotes = await fetchDailyNotes(user.uid);

        setNotes(
          fetchedNotes.sort(
            (a, b) => b.lastModified.getTime() - a.lastModified.getTime()
          )
        );
      } catch (error) {
        console.error("Failed to load daily notes:", error);
      } finally {
        setLoading(false);
      }
    }

    loadNotes();
  }, []);

  const filteredNotes = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) {
      return notes;
    }

    return notes.filter((note) => {
      const tags = note.tags.join(" ").toLowerCase();

      return (
        note.title.toLowerCase().includes(normalizedSearch) ||
        note.contentText.toLowerCase().includes(normalizedSearch) ||
        tags.includes(normalizedSearch)
      );
    });
  }, [notes, search]);

  function handleAddNote() {
    setNoteToEdit(null);
    setIsEditorOpen(true);
  }

  function handleModifyNote() {
    if (!selectedNote) return;

    setNoteToEdit(selectedNote);
    setIsEditorOpen(true);
  }

  async function handleDeleteNote() {
    const user = auth.currentUser;
    if (!user || selectedNoteId === null) return;

    await deleteDailyNote(user.uid, selectedNoteId);

    setNotes((prev) => prev.filter((note) => note.id !== selectedNoteId));
    setSelectedNoteId(null);
  }

  async function handleSaveNote(note: DailyNote) {
    const user = auth.currentUser;
    if (!user) return;

    const exists = notes.some((item) => item.id === note.id);

    if (exists) {
      await updateDailyNote(user.uid, note);
    } else {
      await saveDailyNote(user.uid, note);
    }

    setNotes((prev) => {
      const nextNotes = exists
        ? prev.map((item) => (item.id === note.id ? note : item))
        : [note, ...prev];

      return nextNotes.sort(
        (a, b) => b.lastModified.getTime() - a.lastModified.getTime()
      );
    });

    setSelectedNoteId(note.id);
    setIsEditorOpen(false);
    setNoteToEdit(null);
  }

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>Daily Notes</h1>
        <p className={`muted-text ${styles.description}`}>
          Write, style, search, and review your Korean study notes.
        </p>

        <div className={styles.toolbar}>
          <SearchBar
            value={search}
            onChange={setSearch}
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
                  disabled: selectedNoteId === null,
                },
                {
                  label: "Modify Note",
                  onClick: handleModifyNote,
                  disabled: selectedNoteId === null,
                },
              ]}
            />
          </div>
        </div>
      </div>

      {loading && <p className={styles.statusMessage}>Loading daily notes...</p>}

      {isEditorOpen && (
        <DailyNoteEditor
          noteToEdit={noteToEdit}
          onCancel={() => {
            setIsEditorOpen(false);
            setNoteToEdit(null);
          }}
          onSave={(note) => {
            handleSaveNote(note).catch((error) =>
              console.error("Failed to save daily note:", error)
            );
          }}
        />
      )}

      <div className={styles.notesGrid}>
        {filteredNotes.map((note) => (
          <DailyNoteCard
            key={note.id}
            note={note}
            isSelected={selectedNoteId === note.id}
            onSelect={() =>
              setSelectedNoteId((prev) => (prev === note.id ? null : note.id))
            }
          />
        ))}
      </div>
    </main>
  );
}