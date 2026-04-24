import Modal from "../../../../components/modal/Modal";
import type { CategoryWord } from "../../reducer/CategoriesPageState";
import styles from "./WordDetailModal.module.css";

type WordDetailModalProps = {
  isOpen: boolean;
  word: CategoryWord | null;
  onClose: () => void;
};

export default function WordDetailModal({
  isOpen,
  word,
  onClose,
}: WordDetailModalProps) {
  if (!word) {
    return null;
  }

  const footer = (
    <button type="button" className={styles.closeButton} onClick={onClose}>
      Close
    </button>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Word Details"
      footer={footer}
    >
      <div className={styles.content}>
        <section className={styles.panel}>
          <h3 className={styles.label}>Korean</h3>
          <p className={styles.korean}>{word.korean}</p>
        </section>

        <section className={styles.panel}>
          <h3 className={styles.label}>English Meaning</h3>
          <p className={styles.english}>{word.english}</p>
        </section>
      </div>
    </Modal>
  );
}