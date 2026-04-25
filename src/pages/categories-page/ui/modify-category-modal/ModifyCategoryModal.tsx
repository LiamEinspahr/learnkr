import { useEffect, useState, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import type { Category } from "../../reducer/CategoriesPageState";
import styles from "./ModifyCategoryModal.module.css";

type ModifyCategoryModalProps = {
  isOpen: boolean;
  category: Category | null;
  onClose: () => void;
  onSubmit: (payload: {
    categoryId: number;
    englishName: string;
    koreanName: string;
  }) => void;
  onAddSubcategory: (categoryId: number) => void;
  onDeleteSubcategory: (categoryId: number, subcategoryId: number) => void;
};

export default function ModifyCategoryModal({
  isOpen,
  category,
  onClose,
  onSubmit,
  onAddSubcategory,
  onDeleteSubcategory,
}: ModifyCategoryModalProps) {
  const [englishName, setEnglishName] = useState("");
  const [koreanName, setKoreanName] = useState("");

  useEffect(() => {
    if (!category || !isOpen) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnglishName(category.englishName);
    setKoreanName(category.koreanName);
  }, [category, isOpen]);

  if (!category) {
    return null;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!category) return;

    onSubmit({
      categoryId: category.id,
      englishName: englishName.trim(),
      koreanName: koreanName.trim(),
    });
  }

  const footer = (
    <>
      <button type="button" className={styles.secondaryButton} onClick={onClose}>
        Cancel
      </button>

      <button
        type="submit"
        form="modify-category-form"
        className={styles.primaryButton}
      >
        Save Category
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Modify Category"
      footer={footer}
    >
      <form
        id="modify-category-form"
        className={styles.form}
        onSubmit={handleSubmit}
      >
        <div className={styles.field}>
          <label className={styles.label} htmlFor="categoryEnglishName">
            Category English Name
          </label>
          <input
            id="categoryEnglishName"
            className={styles.input}
            value={englishName}
            onChange={(event) => setEnglishName(event.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="categoryKoreanName">
            Category Korean Name
          </label>
          <input
            id="categoryKoreanName"
            className={styles.input}
            value={koreanName}
            onChange={(event) => setKoreanName(event.target.value)}
          />
        </div>
      </form>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>Subcategories</h3>

          <button
            type="button"
            className={styles.smallButton}
            onClick={() => onAddSubcategory(category.id)}
          >
            + Add Subcategory
          </button>
        </div>

        <div className={styles.list}>
          {category.subcategories.map((subcategory) => (
            <div key={subcategory.id} className={styles.listItem}>
              <div>
                <strong>{subcategory.englishName}</strong>
                <p>{subcategory.koreanName}</p>
              </div>

              <button
                type="button"
                className={styles.dangerButton}
                onClick={() => onDeleteSubcategory(category.id, subcategory.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </section>
    </Modal>
  );
}