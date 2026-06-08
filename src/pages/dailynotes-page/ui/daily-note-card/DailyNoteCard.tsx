import { useState } from "react";
import type { DailyNote } from "../../DailyNotesPage";
import styles from "./DailyNoteCard.module.css";

type DailyNoteCardProps = {
  note: DailyNote;
  isSelected: boolean;
  onSelect: () => void;
  onOpenView: () => void;
};

export default function DailyNoteCard({
  note,
  isSelected,
  onSelect,
  onOpenView,
}: DailyNoteCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const contentId = `daily-note-card-${note.id}-details`;

  return (
    <article
      className={`${styles.card} ${isSelected ? styles.selected : ""}`}
      onDoubleClick={(event) => {
        const target = event.target as HTMLElement;

        if (!isExpanded || target.closest("button, input")) {
          return;
        }

        onOpenView();
      }}
    >
      {isExpanded && (
        <div className={styles.topRow}>
          <input
            className={styles.checkbox}
            type="checkbox"
            checked={isSelected}
            onChange={onSelect}
            aria-label={`Select ${note.title}`}
          />

          <span className={styles.date}>
            {note.lastModified.toLocaleDateString()}
          </span>
        </div>
      )}

      <button
        type="button"
        className={styles.titleButton}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={() => setIsExpanded((prev) => !prev)}
      >
        <h2 className={styles.title}>{note.title}</h2>
      </button>

      {isExpanded && (
        <div id={contentId} className={styles.details}>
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
        </div>
      )}
    </article>
  );
}
