import Modal from "../../../../components/modal/Modal";
import type { DailyNote } from "../../DailyNotesPage";
import styles from "./DailyNoteViewModal.module.css";

type DailyNoteViewModalProps = {
  note: DailyNote | null;
  isOpen: boolean;
  onClose: () => void;
};

export default function DailyNoteViewModal({
  note,
  isOpen,
  onClose,
}: DailyNoteViewModalProps) {
  if (!note) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={note.title}
      className={styles.modal}
    >
      <div className={styles.content}>
        <div
          className={styles.body}
          dangerouslySetInnerHTML={{ __html: note.contentHtml }}
        />

        <div className={styles.tagRow}>
          {note.tags.length > 0 ? (
            note.tags.map((tag) => (
              <span key={tag} className={styles.tag}>
                #{tag}
              </span>
            ))
          ) : (
            <span className={styles.emptyTags}>No tags</span>
          )}
        </div>
      </div>
    </Modal>
  );
}
