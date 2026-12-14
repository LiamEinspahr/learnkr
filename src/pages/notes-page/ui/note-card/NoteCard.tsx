import type { Note } from "../../../../types/notes/Note";
import { formatNoteType, getNoteDisplayText } from "../../data/noteTypes";
import styles from "./NoteCard.module.css";

type NoteCardProps = {
  note: Note;
  isSelected: boolean;
  onSelect: (note: Note) => void;
  onOpen: (note: Note) => void;
};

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
          <span className={styles.category}>{formatNoteType(note.type)}</span>
          <h2 className={styles.text}>{displayText}</h2>
          <p className={styles.meaning}>{note.meaning}</p>
        </div>
      </button>
    </div>
  );
}