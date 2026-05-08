import type { DailyNote } from "../../DailyNotesPage";
import styles from "./DailyNoteCard.module.css";

type DailyNoteCardProps = {
  note: DailyNote;
  isSelected: boolean;
  onSelect: () => void;
};

export default function DailyNoteCard({
  note,
  isSelected,
  onSelect,
}: DailyNoteCardProps) {
  return (
    <article className={`${styles.card} ${isSelected ? styles.selected : ""}`}>
      <div className={styles.topRow}>
        <label className={styles.checkboxLabel}>
          <input type="checkbox" checked={isSelected} onChange={onSelect} />
        </label>

        <span className={styles.date}>
          {note.lastModified.toLocaleDateString()}
        </span>
      </div>

      <h2 className={styles.title}>{note.title}</h2>

      <div
        className={styles.preview}
        dangerouslySetInnerHTML={{ __html: note.contentHtml }}
      />

      {note.tags.length > 0 && (
        <div className={styles.tagRow}>
          {note.tags.map((tag) => (
            <span key={tag} className={styles.tag}>
              #{tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}