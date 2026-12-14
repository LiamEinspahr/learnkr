import { useEffect, useMemo, useReducer } from "react";
import SearchBar from "../../components/search-bar/SearchBar";
import { auth } from "../../lib/firebase";
import {
  deleteResourceCategory,
  fetchResourceCategories,
  saveResourceCategory,
  updateResourceCategory,
} from "../../services/resourcesService";
import type { ResourceCategory } from "../../types/ResourceCategory";
import { resourceMatchesSearch } from "./data/resourceSearch";
import {
  initialResourcesState,
  resourcesReducer,
} from "./reducer/ResourcesPageReducer";
import ResourceCategoryPanel from "./ui/resource-category-panel/ResourceCategoryPanel";
import ResourceCategorySidebar from "./ui/resource-category-sidebar/ResourceCategorySidebar";
import styles from "./ResourcesPage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

export default function ResourcesPage() {
  const pageTitle = usePageTitle("resources");
  const [state, dispatch] = useReducer(
    resourcesReducer,
    initialResourcesState
  );

  useEffect(() => {
    async function loadResourceCategories() {
      const user = auth.currentUser;
      if (!user) return;

      const categories = await fetchResourceCategories(user.uid);
      dispatch({ type: "SET_CATEGORIES", payload: categories });
    }

    loadResourceCategories()
      .catch((error) => {
        console.error("Failed to load resources:", error);
        dispatch({
          type: "SET_STATUS_MESSAGE",
          payload: "Failed to load resources.",
        });
      })
      .finally(() => dispatch({ type: "SET_LOADING", payload: false }));
  }, []);

  const filteredCategories = useMemo(() => {
    return state.categories.filter((category) =>
      resourceMatchesSearch(category, state.search)
    );
  }, [state.categories, state.search]);

  const selectedCategory =
    state.categories.find(
      (category) => category.id === state.selectedCategoryId
    ) ??
    state.categories[0] ??
    null;

  async function handleAddCategory() {
    const user = auth.currentUser;
    const name = state.newCategory.name.trim();

    if (!user || name === "") return;

    const category: ResourceCategory = {
      id: Date.now(),
      name,
      description: state.newCategory.description.trim(),
      links: [],
    };

    await saveResourceCategory(user.uid, category);
    dispatch({ type: "ADD_CATEGORY", payload: category });
  }

  async function handleUpdateCategory(category: ResourceCategory) {
    const user = auth.currentUser;
    if (!user) return;

    await updateResourceCategory(user.uid, category);
    dispatch({ type: "UPDATE_CATEGORY", payload: category });
  }

  async function handleDeleteCategory(category: ResourceCategory) {
    const user = auth.currentUser;
    if (!user) return;

    await deleteResourceCategory(user.uid, category.id);
    dispatch({ type: "DELETE_CATEGORY", payload: category.id });
  }

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>{pageTitle}</h1>
        <p className={`muted-text ${styles.description}`}>
          Save Korean learning websites into searchable categories.
        </p>

        <div className={styles.toolbar}>
          <SearchBar
            value={state.search}
            onChange={(value) =>
              dispatch({ type: "SET_SEARCH", payload: value })
            }
            placeholder="Search categories, links, labels, or tags..."
            label="Resources Search"
            className={styles.searchBarOverride}
          />
        </div>
      </div>

      <section className={styles.resourceShell}>
        <ResourceCategorySidebar
          categories={filteredCategories}
          selectedCategoryId={selectedCategory?.id ?? null}
          isLoading={state.isLoading}
          isCategoryFormOpen={state.isCategoryFormOpen}
          newCategory={state.newCategory}
          onToggleCategoryForm={() =>
            dispatch({ type: "TOGGLE_CATEGORY_FORM" })
          }
          onCategoryFormChange={(field, value) =>
            dispatch({
              type: "SET_NEW_CATEGORY_FIELD",
              payload: { field, value },
            })
          }
          onAddCategory={() => {
            handleAddCategory().catch((error) =>
              console.error("Failed to add category:", error)
            );
          }}
          onSelectCategory={(categoryId) =>
            dispatch({ type: "SET_SELECTED_CATEGORY", payload: categoryId })
          }
        />

        {selectedCategory ? (
          <ResourceCategoryPanel
            key={selectedCategory.id}
            category={selectedCategory}
            search={state.search}
            statusMessage={state.statusMessage}
            onStatusMessage={(message) =>
              dispatch({ type: "SET_STATUS_MESSAGE", payload: message })
            }
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        ) : (
          <section className={styles.emptyPanel}>
            <p className={styles.emptyState}>
              Add a category to start saving resource links.
            </p>
            <p className={styles.statusText} aria-live="polite">
              {state.statusMessage}
            </p>
          </section>
        )}
      </section>
    </main>
  );
}
