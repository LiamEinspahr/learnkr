import { useEffect, useMemo, useReducer } from "react";
import { auth } from "../../lib/firebase";
import {
  deleteCategory,
  fetchCategories,
  saveCategory,
  updateCategory,
} from "../../services/categoriesService";
import SearchBar from "../../components/search-bar/SearchBar";
import SecondaryHeader from "../../components/secondary-header/SecondaryHeader";
import {
  categoriesReducer,
  initialCategoriesState,
} from "./reducer/CategoriesPageReducer";
import type {
  Category,
  CategoryWord,
  Subcategory,
} from "./reducer/CategoriesPageState";
import CategoryCard from "./ui/category-card/CategoryCard";
import ModifyCategoryModal from "./ui/modify-category-modal/ModifyCategoryModal";
import ModifySubcategoryModal from "./ui/modify-subcategory-modal/ModifySubcategoryModal";
import WordDetailModal from "./ui/word-detail-modal/WordDetailModal";
import styles from "./CategoriesPage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

function categoryMatchesSearch(category: Category, search: string) {
  const normalizedSearch = search.trim().toLowerCase();

  if (normalizedSearch === "") {
    return true;
  }

  const categoryMatches =
    category.englishName.toLowerCase().includes(normalizedSearch) ||
    category.koreanName.toLowerCase().includes(normalizedSearch);

  const subcategoryMatches = category.subcategories.some((subcategory) => {
    const subcategoryNameMatches =
      subcategory.englishName.toLowerCase().includes(normalizedSearch) ||
      subcategory.koreanName.toLowerCase().includes(normalizedSearch);

    const wordMatches = subcategory.words.some(
      (word) =>
        word.korean.toLowerCase().includes(normalizedSearch) ||
        word.english.toLowerCase().includes(normalizedSearch)
    );

    return subcategoryNameMatches || wordMatches;
  });

  return categoryMatches || subcategoryMatches;
}

export default function CategoriesPage() {
  const pageTitle = usePageTitle("categories");
  const [state, dispatch] = useReducer(
    categoriesReducer,
    initialCategoriesState
  );

  useEffect(() => {
    async function loadCategories() {
      const user = auth.currentUser;
      if (!user) return;

      const categories = await fetchCategories(user.uid);
      dispatch({ type: "SET_CATEGORIES", payload: categories });
    }

    loadCategories().catch((error) => {
      console.error("Failed to load categories:", error);
    });
  }, []);

  const filteredCategories = useMemo(() => {
    return state.categories.filter((category) =>
      categoryMatchesSearch(category, state.search)
    );
  }, [state.categories, state.search]);

  const selectedCategory = state.categories.find(
    (category) => category.id === state.selectedCategoryId
  );

  const selectedSubcategory = selectedCategory?.subcategories.find(
    (subcategory) => subcategory.id === state.selectedSubcategoryId
  );

  async function handleAddCategory() {
    const user = auth.currentUser;
    if (!user) return;

    const newCategory: Category = {
      id: Date.now(),
      englishName: "New Category",
      koreanName: "새 카테고리",
      subcategories: [],
    };

    await saveCategory(user.uid, newCategory);
    dispatch({ type: "ADD_CATEGORY", payload: newCategory });
  }

  async function handleDeleteCategory() {
    const user = auth.currentUser;
    if (!user || !selectedCategory) return;

    await deleteCategory(user.uid, selectedCategory.id);
    dispatch({ type: "DELETE_CATEGORY", payload: selectedCategory.id });
  }

  async function handleAddSubcategory(categoryId: number) {
    const user = auth.currentUser;
    if (!user) return;

    const category = state.categories.find((item) => item.id === categoryId);
    if (!category) return;

    const newSubcategory: Subcategory = {
      id: Date.now(),
      englishName: "New Subcategory",
      koreanName: "새 하위 카테고리",
      words: [],
    };

    const updatedCategory: Category = {
      ...category,
      subcategories: [...category.subcategories, newSubcategory],
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "ADD_SUBCATEGORY",
      payload: {
        categoryId,
        subcategory: newSubcategory,
      },
    });
  }

  async function handleModifyCategory(payload: {
    categoryId: number;
    englishName: string;
    koreanName: string;
  }) {
    const user = auth.currentUser;
    if (!user) return;

    const category = state.categories.find(
      (item) => item.id === payload.categoryId
    );
    if (!category) return;

    const updatedCategory: Category = {
      ...category,
      englishName: payload.englishName,
      koreanName: payload.koreanName,
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "MODIFY_CATEGORY",
      payload,
    });
  }

  async function handleDeleteSubcategory(
    categoryId: number,
    subcategoryId: number
  ) {
    const user = auth.currentUser;
    if (!user) return;

    const category = state.categories.find((item) => item.id === categoryId);
    if (!category) return;

    const updatedCategory: Category = {
      ...category,
      subcategories: category.subcategories.filter(
        (subcategory) => subcategory.id !== subcategoryId
      ),
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "DELETE_SUBCATEGORY",
      payload: { categoryId, subcategoryId },
    });
  }

  async function handleModifySubcategory(payload: {
    categoryId: number;
    subcategoryId: number;
    englishName: string;
    koreanName: string;
  }) {
    const user = auth.currentUser;
    if (!user) return;

    const category = state.categories.find(
      (item) => item.id === payload.categoryId
    );
    if (!category) return;

    const updatedCategory: Category = {
      ...category,
      subcategories: category.subcategories.map((subcategory) =>
        subcategory.id === payload.subcategoryId
          ? {
              ...subcategory,
              englishName: payload.englishName,
              koreanName: payload.koreanName,
            }
          : subcategory
      ),
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "MODIFY_SUBCATEGORY",
      payload,
    });
  }

  async function handleAddWordToSelectedSubcategory(word: CategoryWord) {
    const user = auth.currentUser;
    if (!user || !selectedCategory || !selectedSubcategory) return;

    const updatedCategory: Category = {
      ...selectedCategory,
      subcategories: selectedCategory.subcategories.map((subcategory) =>
        subcategory.id === selectedSubcategory.id
          ? { ...subcategory, words: [...subcategory.words, word] }
          : subcategory
      ),
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "ADD_WORD_TO_SUBCATEGORY",
      payload: {
        categoryId: selectedCategory.id,
        subcategoryId: selectedSubcategory.id,
        word,
      },
    });
  }

  async function handleDeleteWordFromSelectedSubcategory(wordId: number) {
    const user = auth.currentUser;
    if (!user || !selectedCategory || !selectedSubcategory) return;

    const updatedCategory: Category = {
      ...selectedCategory,
      subcategories: selectedCategory.subcategories.map((subcategory) =>
        subcategory.id === selectedSubcategory.id
          ? {
              ...subcategory,
              words: subcategory.words.filter((word) => word.id !== wordId),
            }
          : subcategory
      ),
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "DELETE_WORD_FROM_SUBCATEGORY",
      payload: {
        categoryId: selectedCategory.id,
        subcategoryId: selectedSubcategory.id,
        wordId,
      },
    });
  }

  async function handleModifyWordInSelectedSubcategory(
    wordId: number,
    korean: string,
    english: string
  ) {
    const user = auth.currentUser;
    if (!user || !selectedCategory || !selectedSubcategory) return;

    const updatedCategory: Category = {
      ...selectedCategory,
      subcategories: selectedCategory.subcategories.map((subcategory) =>
        subcategory.id === selectedSubcategory.id
          ? {
              ...subcategory,
              words: subcategory.words.map((word) =>
                word.id === wordId ? { ...word, korean, english } : word
              ),
            }
          : subcategory
      ),
    };

    await updateCategory(user.uid, updatedCategory);

    dispatch({
      type: "MODIFY_WORD_IN_SUBCATEGORY",
      payload: {
        categoryId: selectedCategory.id,
        subcategoryId: selectedSubcategory.id,
        wordId,
        korean,
        english,
      },
    });
  }

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>{pageTitle}</h1>
        <p className={`muted-text ${styles.description}`}>
          Browse vocabulary groups and their connected subcategories.
        </p>

        <div className={styles.toolbar}>
          <SearchBar
            value={state.search}
            onChange={(value) =>
              dispatch({ type: "SET_SEARCH", payload: value })
            }
            placeholder="Search categories, subcategories, or words..."
            label="Category Search"
            className={styles.searchBarOverride}
          />

          <div className={styles.toolbarActions}>
            <SecondaryHeader
              title="Category Controls"
              actions={[
                {
                  label: "Add Category",
                  onClick: () => {
                    handleAddCategory().catch((error) =>
                      console.error("Failed to add category:", error)
                    );
                  },
                },
                {
                  label: "Delete Category",
                  onClick: () => {
                    handleDeleteCategory().catch((error) =>
                      console.error("Failed to delete category:", error)
                    );
                  },
                  disabled: state.selectedCategoryId === null,
                },
                {
                  label: "Modify Category",
                  onClick: () =>
                    dispatch({ type: "OPEN_MODIFY_CATEGORY_MODAL" }),
                  disabled: state.selectedCategoryId === null,
                },
                {
                  label: "Modify Subcategory",
                  onClick: () =>
                    selectedCategory &&
                    selectedSubcategory &&
                    dispatch({
                      type: "OPEN_MODIFY_SUBCATEGORY_MODAL",
                      payload: {
                        categoryId: selectedCategory.id,
                        subcategoryId: selectedSubcategory.id,
                      },
                    }),
                  disabled: state.selectedSubcategoryId === null,
                },
              ]}
            />
          </div>
        </div>
      </div>

      <div className={styles.categoryGrid}>
        {filteredCategories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            selectedCategoryId={state.selectedCategoryId}
            selectedSubcategoryId={state.selectedSubcategoryId}
            onSelectCategory={(categoryId) =>
              dispatch({ type: "SELECT_CATEGORY", payload: categoryId })
            }
            onSelectSubcategory={(categoryId, subcategoryId) =>
              dispatch({
                type: "SELECT_SUBCATEGORY",
                payload: { categoryId, subcategoryId },
              })
            }
            onAddSubcategory={(categoryId) => {
              handleAddSubcategory(categoryId).catch((error) =>
                console.error("Failed to add subcategory:", error)
              );
            }}
            onOpenWord={(word) =>
              dispatch({ type: "OPEN_WORD_DETAIL_MODAL", payload: word })
            }
          />
        ))}
      </div>

      <ModifyCategoryModal
        isOpen={state.isModifyCategoryModalOpen}
        category={selectedCategory ?? null}
        onClose={() => dispatch({ type: "CLOSE_MODIFY_CATEGORY_MODAL" })}
        onSubmit={(payload) => {
          handleModifyCategory(payload).catch((error) =>
            console.error("Failed to modify category:", error)
          );
        }}
        onAddSubcategory={(categoryId) => {
          handleAddSubcategory(categoryId).catch((error) =>
            console.error("Failed to add subcategory:", error)
          );
        }}
        onDeleteSubcategory={(categoryId, subcategoryId) => {
          handleDeleteSubcategory(categoryId, subcategoryId).catch((error) =>
            console.error("Failed to delete subcategory:", error)
          );
        }}
      />

      <ModifySubcategoryModal
        isOpen={state.isModifySubcategoryModalOpen}
        category={selectedCategory ?? null}
        subcategory={selectedSubcategory ?? null}
        onClose={() => dispatch({ type: "CLOSE_MODIFY_SUBCATEGORY_MODAL" })}
        onSubmit={(payload) => {
          handleModifySubcategory(payload).catch((error) =>
            console.error("Failed to modify subcategory:", error)
          );
        }}
        onAddWord={(word) => {
          handleAddWordToSelectedSubcategory(word).catch((error) =>
            console.error("Failed to add word:", error)
          );
        }}
        onDeleteWord={(wordId) => {
          handleDeleteWordFromSelectedSubcategory(wordId).catch((error) =>
            console.error("Failed to delete word:", error)
          );
        }}
        onModifyWord={(wordId, korean, english) => {
          handleModifyWordInSelectedSubcategory(
            wordId,
            korean,
            english
          ).catch((error) =>
            console.error("Failed to modify word:", error)
          );
        }}
      />

      <WordDetailModal
        isOpen={state.isWordDetailModalOpen}
        word={state.detailWord}
        onClose={() => dispatch({ type: "CLOSE_WORD_DETAIL_MODAL" })}
      />
    </main>
  );
}