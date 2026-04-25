import type {
  CategoriesAction,
  CategoriesState,
} from "./CategoriesPageState";

export const initialCategoriesState: CategoriesState = {
  categories: [
    {
      id: 1,
      englishName: "Indefinite Pronouns",
      koreanName: "부정대명사",
      subcategories: [
        {
          id: 1,
          englishName: "Every-",
          koreanName: "모든-",
          words: [
            { id: 1, korean: "모두", english: "everyone" },
            { id: 2, korean: "모든 것", english: "everything" },
            { id: 3, korean: "어디든지", english: "everywhere" },
          ],
        },
        {
          id: 2,
          englishName: "All-",
          koreanName: "전체-",
          words: [
            { id: 4, korean: "모든 사람", english: "all people" },
            { id: 5, korean: "모든 것", english: "all things" },
          ],
        },
      ],
    },
  ],

  search: "",

  selectedCategoryId: null,
  selectedSubcategoryId: null,

  detailWord: null,
  isWordDetailModalOpen: false,

  isAddCategoryModalOpen: false,
  isModifyCategoryModalOpen: false,
  isDeleteCategoryModalOpen: false,

  isAddSubcategoryModalOpen: false,
  isModifySubcategoryModalOpen: false,
  isDeleteSubcategoryModalOpen: false,
};

export function categoriesReducer(
  state: CategoriesState,
  action: CategoriesAction
): CategoriesState {
  switch (action.type) {
    case "SET_SEARCH":
      return {
        ...state,
        search: action.payload,
      };

    case "SET_CATEGORIES":
      return {
        ...state,
        categories: action.payload,
      };

    case "SELECT_CATEGORY":
      return {
        ...state,
        selectedCategoryId:
          state.selectedCategoryId === action.payload ? null : action.payload,
        selectedSubcategoryId: null,
      };

    case "CLEAR_SELECTED_CATEGORY":
      return {
        ...state,
        selectedCategoryId: null,
        selectedSubcategoryId: null,
      };

    case "SELECT_SUBCATEGORY":
      return {
        ...state,
        selectedCategoryId: action.payload.categoryId,
        selectedSubcategoryId:
          state.selectedSubcategoryId === action.payload.subcategoryId
            ? null
            : action.payload.subcategoryId,
      };

    case "CLEAR_SELECTED_SUBCATEGORY":
      return {
        ...state,
        selectedSubcategoryId: null,
      };

    case "OPEN_WORD_DETAIL_MODAL":
      return {
        ...state,
        detailWord: action.payload,
        isWordDetailModalOpen: true,
      };

    case "CLOSE_WORD_DETAIL_MODAL":
      return {
        ...state,
        detailWord: null,
        isWordDetailModalOpen: false,
      };

    case "OPEN_ADD_CATEGORY_MODAL":
      return {
        ...state,
        isAddCategoryModalOpen: true,
      };

    case "CLOSE_ADD_CATEGORY_MODAL":
      return {
        ...state,
        isAddCategoryModalOpen: false,
      };

    case "OPEN_MODIFY_CATEGORY_MODAL":
      return {
        ...state,
        isModifyCategoryModalOpen: true,
      };

    case "CLOSE_MODIFY_CATEGORY_MODAL":
      return {
        ...state,
        isModifyCategoryModalOpen: false,
      };

    case "OPEN_DELETE_CATEGORY_MODAL":
      return {
        ...state,
        isDeleteCategoryModalOpen: true,
      };

    case "CLOSE_DELETE_CATEGORY_MODAL":
      return {
        ...state,
        isDeleteCategoryModalOpen: false,
      };

    case "OPEN_ADD_SUBCATEGORY_MODAL":
      return {
        ...state,
        selectedCategoryId: action.payload,
        selectedSubcategoryId: null,
        isAddSubcategoryModalOpen: true,
      };

    case "CLOSE_ADD_SUBCATEGORY_MODAL":
      return {
        ...state,
        isAddSubcategoryModalOpen: false,
      };

    case "OPEN_MODIFY_SUBCATEGORY_MODAL":
      return {
        ...state,
        selectedCategoryId: action.payload.categoryId,
        selectedSubcategoryId: action.payload.subcategoryId,
        isModifySubcategoryModalOpen: true,
      };

    case "CLOSE_MODIFY_SUBCATEGORY_MODAL":
      return {
        ...state,
        isModifySubcategoryModalOpen: false,
      };

    case "OPEN_DELETE_SUBCATEGORY_MODAL":
      return {
        ...state,
        selectedCategoryId: action.payload.categoryId,
        selectedSubcategoryId: action.payload.subcategoryId,
        isDeleteSubcategoryModalOpen: true,
      };

    case "CLOSE_DELETE_SUBCATEGORY_MODAL":
      return {
        ...state,
        isDeleteSubcategoryModalOpen: false,
      };

    case "ADD_CATEGORY":
      return {
        ...state,
        categories: [...state.categories, action.payload],
        isAddCategoryModalOpen: false,
      };

    case "MODIFY_CATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                englishName: action.payload.englishName,
                koreanName: action.payload.koreanName,
              }
            : category
        ),
        isModifyCategoryModalOpen: false,
      };

    case "DELETE_CATEGORY":
      return {
        ...state,
        categories: state.categories.filter(
          (category) => category.id !== action.payload
        ),
        selectedCategoryId: null,
        selectedSubcategoryId: null,
        isDeleteCategoryModalOpen: false,
      };

    case "ADD_SUBCATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                subcategories: [
                  ...category.subcategories,
                  action.payload.subcategory,
                ],
              }
            : category
        ),
        isAddSubcategoryModalOpen: false,
      };

    case "MODIFY_SUBCATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                subcategories: category.subcategories.map((subcategory) =>
                  subcategory.id === action.payload.subcategoryId
                    ? {
                        ...subcategory,
                        englishName: action.payload.englishName,
                        koreanName: action.payload.koreanName,
                      }
                    : subcategory
                ),
              }
            : category
        ),
        isModifySubcategoryModalOpen: false,
      };

    case "DELETE_SUBCATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                subcategories: category.subcategories.filter(
                  (subcategory) =>
                    subcategory.id !== action.payload.subcategoryId
                ),
              }
            : category
        ),
        selectedSubcategoryId: null,
        isDeleteSubcategoryModalOpen: false,
      };

    case "ADD_WORD_TO_SUBCATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                subcategories: category.subcategories.map((subcategory) =>
                  subcategory.id === action.payload.subcategoryId
                    ? {
                        ...subcategory,
                        words: [...subcategory.words, action.payload.word],
                      }
                    : subcategory
                ),
              }
            : category
        ),
      };

    case "DELETE_WORD_FROM_SUBCATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                subcategories: category.subcategories.map((subcategory) =>
                  subcategory.id === action.payload.subcategoryId
                    ? {
                        ...subcategory,
                        words: subcategory.words.filter(
                          (word) => word.id !== action.payload.wordId
                        ),
                      }
                    : subcategory
                ),
              }
            : category
        ),
      };

    case "MODIFY_WORD_IN_SUBCATEGORY":
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.payload.categoryId
            ? {
                ...category,
                subcategories: category.subcategories.map((subcategory) =>
                  subcategory.id === action.payload.subcategoryId
                    ? {
                        ...subcategory,
                        words: subcategory.words.map((word) =>
                          word.id === action.payload.wordId
                            ? {
                                ...word,
                                korean: action.payload.korean,
                                english: action.payload.english,
                              }
                            : word
                        ),
                      }
                    : subcategory
                ),
              }
            : category
        ),
      };

    default:
      return state;
  }
}