import type { ResourceCategory } from "../../../../types/ResourceCategory";
import type { CategoryForm } from "../../reducer/ResourcesPageState";
import styles from "./ResourceCategorySidebar.module.css";

type ResourceCategorySidebarProps = {
  categories: ResourceCategory[];
  selectedCategoryId: number | null;
  isLoading: boolean;
  isCategoryFormOpen: boolean;
  newCategory: CategoryForm;
  onToggleCategoryForm: () => void;
  onCategoryFormChange: (field: keyof CategoryForm, value: string) => void;
  onAddCategory: () => void;
  onSelectCategory: (categoryId: number) => void;
};

export default function ResourceCategorySidebar({
  categories,
  selectedCategoryId,
  isLoading,
  isCategoryFormOpen,
  newCategory,
  onToggleCategoryForm,
  onCategoryFormChange,
  onAddCategory,
  onSelectCategory,
}: ResourceCategorySidebarProps) {
  return (
    <aside className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>Categories</h2>
        <div className={styles.headerActions}>
          <span className={styles.counter}>{categories.length} shown</span>
          <button
            className={styles.secondaryButton}
            type="button"
            aria-expanded={isCategoryFormOpen}
            onClick={onToggleCategoryForm}
          >
            {isCategoryFormOpen ? "Close" : "New"}
          </button>
        </div>
      </div>

      {isCategoryFormOpen && (
        <form
          className={styles.collapsibleForm}
          onSubmit={(event) => {
            event.preventDefault();
            onAddCategory();
          }}
        >
          <label className={styles.field}>
            <span className={styles.label}>Name</span>
            <input
              className={styles.input}
              value={newCategory.name}
              onChange={(event) =>
                onCategoryFormChange("name", event.target.value)
              }
              placeholder="Grammar"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Description</span>
            <input
              className={styles.input}
              value={newCategory.description}
              onChange={(event) =>
                onCategoryFormChange("description", event.target.value)
              }
              placeholder="Sites for grammar references"
            />
          </label>

          <div className={styles.buttonRow}>
            <button className={styles.button} type="submit">
              Add Category
            </button>
          </div>
        </form>
      )}

      <div className={styles.categoryList}>
        {isLoading ? (
          <p className={styles.emptyState}>Loading resources...</p>
        ) : categories.length === 0 ? (
          <p className={styles.emptyState}>No categories yet.</p>
        ) : (
          categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`${styles.categoryButton} ${
                category.id === selectedCategoryId
                  ? styles.selectedCategory
                  : ""
              }`}
              onClick={() => onSelectCategory(category.id)}
            >
              <span className={styles.categoryName}>{category.name}</span>
              <span className={styles.categoryMeta}>
                {category.links.length}{" "}
                {category.links.length === 1 ? "link" : "links"}
              </span>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
