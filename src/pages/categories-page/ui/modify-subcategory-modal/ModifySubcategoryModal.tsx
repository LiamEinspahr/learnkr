import { useState, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import type {
  Category,
  CategoryWord,
  Subcategory,
} from "../../reducer/CategoriesPageState";
import styles from "./ModifySubcategoryModal.module.css";

type ModifySubcategoryModalProps = {
  isOpen: boolean;
  category: Category | null;
  subcategory: Subcategory | null;
  onClose: () => void;
  onSubmit: (payload: {
    categoryId: number;
    subcategoryId: number;
    englishName: string;
    koreanName: string;
  }) => void;
  onAddWord: (word: CategoryWord) => void;
  onDeleteWord: (wordId: number) => void;
  onModifyWord: (wordId: number, korean: string, english: string) => void;
};

export default function ModifySubcategoryModal({
  isOpen,
  category,
  subcategory,
  onClose,
  onSubmit,
  onAddWord,
  onDeleteWord,
  onModifyWord,
}: ModifySubcategoryModalProps) {
  const [englishName, setEnglishName] = useState("");
  const [koreanName, setKoreanName] = useState("");
  const [newWordKorean, setNewWordKorean] = useState("");
  const [newWordEnglish, setNewWordEnglish] = useState("");

  if (!category || !subcategory) {
    return null;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    onSubmit({
      categoryId: category.id,
      subcategoryId: subcategory.id,
      englishName: englishName.trim() || subcategory.englishName,
      koreanName: koreanName.trim() || subcategory.koreanName,
    });
  }

  function handleAddWord() {
    if (!newWordKorean.trim() || !newWordEnglish.trim()) return;

    onAddWord({
      id: Date.now(),
      korean: newWordKorean.trim(),
      english: newWordEnglish.trim(),
    });

    setNewWordKorean("");
    setNewWordEnglish("");
  }

  const footer = (
    <>
      <button type="button" className={styles.secondaryButton} onClick={onClose}>
        Cancel
      </button>

      <button
        type="submit"
        form="modify-subcategory-form"
        className={styles.primaryButton}
      >
        Save Subcategory
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Modify Subcategory"
      footer={footer}
    >
      <div className={styles.content}>
        <section className={styles.parentInfo}>
          <h3>{category.englishName}</h3>
          <p>{category.koreanName}</p>
        </section>

        <form
          id="modify-subcategory-form"
          className={styles.form}
          onSubmit={handleSubmit}
        >
          <div className={styles.field}>
            <label className={styles.label}>Subcategory English Name</label>
            <input
              className={styles.input}
              value={englishName || subcategory.englishName}
              onChange={(event) => setEnglishName(event.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Subcategory Korean Name</label>
            <input
              className={styles.input}
              value={koreanName || subcategory.koreanName}
              onChange={(event) => setKoreanName(event.target.value)}
            />
          </div>
        </form>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Words</h3>

          <div className={styles.addWordRow}>
            <input
              className={styles.input}
              value={newWordKorean}
              onChange={(event) => setNewWordKorean(event.target.value)}
              placeholder="Korean"
            />

            <input
              className={styles.input}
              value={newWordEnglish}
              onChange={(event) => setNewWordEnglish(event.target.value)}
              placeholder="English"
            />

            <button
              type="button"
              className={styles.smallButton}
              onClick={handleAddWord}
            >
              Add Word
            </button>
          </div>

          <div className={styles.wordList}>
            {subcategory.words.map((word) => (
              <div key={word.id} className={styles.wordItem}>
                <input
                  className={styles.input}
                  defaultValue={word.korean}
                  onBlur={(event) =>
                    onModifyWord(word.id, event.target.value, word.english)
                  }
                />

                <input
                  className={styles.input}
                  defaultValue={word.english}
                  onBlur={(event) =>
                    onModifyWord(word.id, word.korean, event.target.value)
                  }
                />

                <button
                  type="button"
                  className={styles.dangerButton}
                  onClick={() => onDeleteWord(word.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Modal>
  );
}