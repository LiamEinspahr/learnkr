import type { VocabWordRow } from "../../../../types/VocabWord";
import Modal from "../../../../components/modal/Modal";
import styles from "./DeleteVocabularyModal.module.css";

type DeleteVocabularyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (wordsToDelete: VocabWordRow[]) => void;
  wordsToDelete: VocabWordRow[];
};

export default function DeleteVocabularyModal({
  isOpen,
  onClose,
  onSubmit,
  wordsToDelete,
}: DeleteVocabularyModalProps) {
  const wordCount = wordsToDelete.length;

  function handleDelete() {
    onSubmit(wordsToDelete);
    onClose();
  }

  const footer = (
    <>
      <button
        type="button"
        className={styles.cancelButton}
        onClick={onClose}
      >
        Cancel
      </button>

      <button
        type="button"
        className={styles.deleteButton}
        onClick={handleDelete}
        disabled={wordCount === 0}
      >
        Delete
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Vocabulary"
      footer={footer}
    >
      <div className={styles.content}>
        <p className={styles.message}>
          {wordCount === 0
            ? "No vocabulary words are selected."
            : wordCount === 1
            ? "Are you sure you want to delete this vocabulary word?"
            : `Are you sure you want to delete these ${wordCount} vocabulary words?`}
        </p>

        {wordCount > 0 && (
          <ul className={styles.wordList}>
            {wordsToDelete.map((word) => (
              <li key={word.id} className={styles.wordItem}>
                <span className={styles.korean}>{word.korean}</span>
                <span className={styles.english}>{word.english}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}