import Modal from "../../../../components/modal/Modal";
import type { Note } from "../../../../types/notes/Note";
import styles from "./DeleteNoteModal.module.css";

type DeleteNoteModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  notesToDelete: Note[];
};

function getNoteDisplayText(note: Note): string {
  switch (note.type) {
    case "abbreviation":
    case "conjugation":
    case "idiom":
    case "vernacular":
      return note.text;
    case "hanja":
      return note.character;
    case "particle":
      return note.particle;
    case "syntax":
      return note.structure;
    default:
      return "";
  }
}

function formatNoteType(type: Note["type"]) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export default function DeleteNoteModal({
  isOpen,
  onClose,
  onSubmit,
  notesToDelete,
}: DeleteNoteModalProps) {
  const noteCount = notesToDelete.length;

  const footer = (
    <>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onClose}
      >
        Cancel
      </button>

      <button
        type="button"
        className={styles.deleteButton}
        onClick={onSubmit}
        disabled={noteCount === 0}
      >
        Delete
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Notes"
      footer={footer}
    >
      <div className={styles.content}>
        <p className={styles.message}>
          {noteCount === 0
            ? "No notes are selected."
            : noteCount === 1
              ? "Are you sure you want to delete this note?"
              : `Are you sure you want to delete these ${noteCount} notes?`}
        </p>

        {noteCount > 0 && (
          <ul className={styles.noteList}>
            {notesToDelete.map((note) => (
              <li key={note.id} className={styles.noteItem}>
                <span className={styles.noteType}>
                  {formatNoteType(note.type)}
                </span>
                <span className={styles.noteText}>
                  {getNoteDisplayText(note)}
                </span>
                <span className={styles.noteMeaning}>{note.meaning}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}