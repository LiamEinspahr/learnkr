import type { ResourceCategory } from "../../../types/ResourceCategory";

export type CategoryForm = {
  name: string;
  description: string;
};

export type ResourcesState = {
  categories: ResourceCategory[];
  search: string;
  selectedCategoryId: number | null;
  isLoading: boolean;
  statusMessage: string;
  newCategory: CategoryForm;
  isCategoryFormOpen: boolean;
};

export type ResourcesAction =
  | { type: "SET_CATEGORIES"; payload: ResourceCategory[] }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_SELECTED_CATEGORY"; payload: number }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_STATUS_MESSAGE"; payload: string }
  | {
      type: "SET_NEW_CATEGORY_FIELD";
      payload: {
        field: keyof CategoryForm;
        value: string;
      };
    }
  | { type: "TOGGLE_CATEGORY_FORM" }
  | { type: "CLOSE_CATEGORY_FORM" }
  | { type: "ADD_CATEGORY"; payload: ResourceCategory }
  | { type: "UPDATE_CATEGORY"; payload: ResourceCategory }
  | { type: "DELETE_CATEGORY"; payload: number };
