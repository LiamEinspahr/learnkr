import { useState } from "react";
import type {
  Category,
  CategoryWord,
} from "../../reducer/CategoriesPageState";
import styles from "./CategoryCard.module.css";

type CategoryCardProps = {
  category: Category;
  selectedCategoryId: number | null;
  selectedSubcategoryId: number | null;
  onSelectCategory: (categoryId: number) => void;
  onSelectSubcategory: (categoryId: number, subcategoryId: number) => void;
  onAddSubcategory: (categoryId: number) => void;
  onOpenWord: (word: CategoryWord) => void;
};

export default function CategoryCard({
  category,
  selectedCategoryId,
  selectedSubcategoryId,
  onSelectCategory,
  onSelectSubcategory,
  onAddSubcategory,
  onOpenWord,
}: CategoryCardProps) {
  const isSelectedCategory = selectedCategoryId === category.id;

  const [isExpanded, setIsExpanded] = useState(false);

  const MAX_VISIBLE_SUBCATEGORIES = 1;

  const visibleSubcategories = isExpanded
    ? category.subcategories
    : category.subcategories.slice(0, MAX_VISIBLE_SUBCATEGORIES);

  const hiddenCount = Math.max(
    category.subcategories.length - MAX_VISIBLE_SUBCATEGORIES,
    0
  );

  return (
    <article
      className={`${styles.card} ${
        isSelectedCategory ? styles.selectedCard : ""
      }`}
    >
      <div className={styles.header}>
        <label className={styles.selectRow}>
          <input
            type="checkbox"
            checked={isSelectedCategory}
            onChange={() => onSelectCategory(category.id)}
          />

          <div>
            <h2 className={styles.categoryName}>{category.englishName}</h2>
            <p className={styles.categoryKoreanName}>{category.koreanName}</p>
            <p className={styles.categoryMeta}>
              {category.subcategories.length} subcategories
            </p>
          </div>
        </label>

        <button
          type="button"
          className={styles.addSubcategoryButton}
          onClick={() => onAddSubcategory(category.id)}
        >
          + Subcategory
        </button>
      </div>

      <div className={styles.subcategoryList}>
        {visibleSubcategories.map((subcategory) => {
          const isSelectedSubcategory =
            isSelectedCategory && selectedSubcategoryId === subcategory.id;

          return (
            <section
              key={subcategory.id}
              className={`${styles.subcategoryCard} ${
                isSelectedSubcategory ? styles.selectedSubcategory : ""
              }`}
            >
              <div className={styles.subcategoryHeader}>
                <label className={styles.subcategorySelectRow}>
                  <input
                    type="checkbox"
                    checked={isSelectedSubcategory}
                    onChange={() =>
                      onSelectSubcategory(category.id, subcategory.id)
                    }
                  />

                  <div>
                    <span className={styles.subcategoryName}>
                      {subcategory.englishName}
                    </span>
                    <p className={styles.subcategoryKoreanName}>
                      {subcategory.koreanName}
                    </p>
                  </div>
                </label>

                <span className={styles.wordCount}>
                  {subcategory.words.length} words
                </span>
              </div>

              <div className={styles.wordRow}>
                {subcategory.words.length === 0 ? (
                  <span className={styles.emptyText}>No words yet</span>
                ) : (
                  subcategory.words.map((word) => (
                    <button
                      key={word.id}
                      type="button"
                      className={styles.wordChip}
                      onClick={() => onOpenWord(word)}
                    >
                      {word.korean}
                    </button>
                  ))
                )}
              </div>
            </section>
          );
        })}
        {hiddenCount > 0 && (
          <button
            type="button"
            className={styles.expandButton}
            onClick={() => setIsExpanded((prev) => !prev)}
          >
            {isExpanded
              ? "Show less"
              : `Show ${hiddenCount} more`}
          </button>
        )}
      </div>
    </article>
  );
}