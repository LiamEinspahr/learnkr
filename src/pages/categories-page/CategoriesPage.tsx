import { useMemo, useReducer } from "react";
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
  const [state, dispatch] = useReducer(
    categoriesReducer,
    initialCategoriesState
  );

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

  function handleAddCategory() {
    const newCategory: Category = {
      id: Date.now(),
      englishName: "New Category",
      koreanName: "새 카테고리",
      subcategories: [],
    };

    dispatch({ type: "ADD_CATEGORY", payload: newCategory });
  }

  function handleDeleteCategory() {
    if (!selectedCategory) return;

    dispatch({ type: "DELETE_CATEGORY", payload: selectedCategory.id });
  }

  function handleAddSubcategory(categoryId: number) {
    const newSubcategory: Subcategory = {
      id: Date.now(),
      englishName: "New Subcategory",
      koreanName: "새 하위 카테고리",
      words: [],
    };

    dispatch({
      type: "ADD_SUBCATEGORY",
      payload: {
        categoryId,
        subcategory: newSubcategory,
      },
    });
  }

  function handleAddWordToSelectedSubcategory(word: CategoryWord) {
    if (!selectedCategory || !selectedSubcategory) return;

    dispatch({
      type: "ADD_WORD_TO_SUBCATEGORY",
      payload: {
        categoryId: selectedCategory.id,
        subcategoryId: selectedSubcategory.id,
        word,
      },
    });
  }

  function handleDeleteWordFromSelectedSubcategory(wordId: number) {
    if (!selectedCategory || !selectedSubcategory) return;

    dispatch({
      type: "DELETE_WORD_FROM_SUBCATEGORY",
      payload: {
        categoryId: selectedCategory.id,
        subcategoryId: selectedSubcategory.id,
        wordId,
      },
    });
  }

  function handleModifyWordInSelectedSubcategory(
    wordId: number,
    korean: string,
    english: string
  ) {
    if (!selectedCategory || !selectedSubcategory) return;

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
        <h1 className={styles.title}>Categories</h1>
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
                  onClick: handleAddCategory,
                },
                {
                  label: "Delete Category",
                  onClick: handleDeleteCategory,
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
            onAddSubcategory={handleAddSubcategory}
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
        onSubmit={(payload) =>
          dispatch({
            type: "MODIFY_CATEGORY",
            payload,
          })
        }
        onAddSubcategory={handleAddSubcategory}
        onDeleteSubcategory={(categoryId, subcategoryId) =>
          dispatch({
            type: "DELETE_SUBCATEGORY",
            payload: { categoryId, subcategoryId },
          })
        }
      />

      <ModifySubcategoryModal
        isOpen={state.isModifySubcategoryModalOpen}
        category={selectedCategory ?? null}
        subcategory={selectedSubcategory ?? null}
        onClose={() => dispatch({ type: "CLOSE_MODIFY_SUBCATEGORY_MODAL" })}
        onSubmit={(payload) =>
          dispatch({
            type: "MODIFY_SUBCATEGORY",
            payload,
          })
        }
        onAddWord={handleAddWordToSelectedSubcategory}
        onDeleteWord={handleDeleteWordFromSelectedSubcategory}
        onModifyWord={handleModifyWordInSelectedSubcategory}
      />

      <WordDetailModal
        isOpen={state.isWordDetailModalOpen}
        word={state.detailWord}
        onClose={() => dispatch({ type: "CLOSE_WORD_DETAIL_MODAL" })}
      />
    </main>
  );
}