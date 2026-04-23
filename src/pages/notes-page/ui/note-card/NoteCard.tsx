import type { Note } from "../../../../types/notes/Note";
import styles from "./NoteCard.module.css";

type NoteCardProps = {
  note: Note;
  isSelected: boolean;
  onSelect: (note: Note) => void;
  onOpen: (note: Note) => void;
};

function getNoteDisplayText(note: Note): string {
  switch (note.type) {
    case "abbreviation":
      return note.text;
    case "conjugation":
      return note.text;
    case "idiom":
      return note.text;
    case "particle":
      return note.particle;
    case "vernacular":
      return note.text;
    case "syntax":
      return note.structure;
    default:
      return "";
  }
}

function formatCategory(type: Note["type"]) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export default function NoteCard({
  note,
  isSelected,
  onSelect,
  onOpen,
}: NoteCardProps) {
  const displayText = getNoteDisplayText(note);

  return (
    <div className={`${styles.card} ${isSelected ? styles.selected : ""}`}>
      <div className={styles.cardTopRow}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onSelect(note)}
          />
        </label>
      </div>

      <button
        type="button"
        className={styles.cardButton}
        onClick={() => onOpen(note)}
      >
        <div className={styles.content}>
          <span className={styles.category}>{formatCategory(note.type)}</span>
          <h2 className={styles.text}>{displayText}</h2>
          <p className={styles.meaning}>{note.meaning}</p>
        </div>
      </button>
    </div>
  );
}