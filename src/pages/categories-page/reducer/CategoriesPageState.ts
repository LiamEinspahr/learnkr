export type CategoryWord = {
  id: number;
  korean: string;
  english: string;
};

export type Subcategory = {
  id: number;
  englishName: string;
  koreanName: string;
  words: CategoryWord[];
};

export type Category = {
  id: number;
  englishName: string;
  koreanName: string;
  subcategories: Subcategory[];
};

export type CategoriesState = {
  categories: Category[];
  search: string;

  selectedCategoryId: number | null;
  selectedSubcategoryId: number | null;

  detailWord: CategoryWord | null;
  isWordDetailModalOpen: boolean;

  isAddCategoryModalOpen: boolean;
  isModifyCategoryModalOpen: boolean;
  isDeleteCategoryModalOpen: boolean;

  isAddSubcategoryModalOpen: boolean;
  isModifySubcategoryModalOpen: boolean;
  isDeleteSubcategoryModalOpen: boolean;
};

export type CategoriesAction =
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_CATEGORIES"; payload: Category[] }
  | { type: "SELECT_CATEGORY"; payload: number }
  | { type: "CLEAR_SELECTED_CATEGORY" }
  | {
      type: "SELECT_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategoryId: number;
      };
    }
  | { type: "CLEAR_SELECTED_SUBCATEGORY" }
  | { type: "OPEN_WORD_DETAIL_MODAL"; payload: CategoryWord }
  | { type: "CLOSE_WORD_DETAIL_MODAL" }
  | { type: "OPEN_ADD_CATEGORY_MODAL" }
  | { type: "CLOSE_ADD_CATEGORY_MODAL" }
  | { type: "OPEN_MODIFY_CATEGORY_MODAL" }
  | { type: "CLOSE_MODIFY_CATEGORY_MODAL" }
  | { type: "OPEN_DELETE_CATEGORY_MODAL" }
  | { type: "CLOSE_DELETE_CATEGORY_MODAL" }
  | { type: "OPEN_ADD_SUBCATEGORY_MODAL"; payload: number }
  | { type: "CLOSE_ADD_SUBCATEGORY_MODAL" }
  | {
      type: "OPEN_MODIFY_SUBCATEGORY_MODAL";
      payload: {
        categoryId: number;
        subcategoryId: number;
      };
    }
  | { type: "CLOSE_MODIFY_SUBCATEGORY_MODAL" }
  | {
      type: "OPEN_DELETE_SUBCATEGORY_MODAL";
      payload: {
        categoryId: number;
        subcategoryId: number;
      };
    }
  | { type: "CLOSE_DELETE_SUBCATEGORY_MODAL" }
  | { type: "ADD_CATEGORY"; payload: Category }
  | {
      type: "MODIFY_CATEGORY";
      payload: {
        categoryId: number;
        englishName: string;
        koreanName: string;
      };
    }
  | { type: "DELETE_CATEGORY"; payload: number }
  | {
      type: "ADD_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategory: Subcategory;
      };
    }
  | {
      type: "MODIFY_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategoryId: number;
        englishName: string;
        koreanName: string;
      };
    }
  | {
      type: "DELETE_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategoryId: number;
      };
    }
  | {
      type: "ADD_WORD_TO_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategoryId: number;
        word: CategoryWord;
      };
    }
  | {
      type: "DELETE_WORD_FROM_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategoryId: number;
        wordId: number;
      };
    }
  | {
      type: "MODIFY_WORD_IN_SUBCATEGORY";
      payload: {
        categoryId: number;
        subcategoryId: number;
        wordId: number;
        korean: string;
        english: string;
      };
    };