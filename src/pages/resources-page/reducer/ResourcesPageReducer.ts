import type { ResourceCategory } from "../../../types/ResourceCategory";
import type { ResourcesAction, ResourcesState } from "./ResourcesPageState";

export const emptyCategoryForm = {
  name: "",
  description: "",
};

function sortCategories(categories: ResourceCategory[]) {
  return [...categories].sort((first, second) =>
    first.name.localeCompare(second.name)
  );
}

export const initialResourcesState: ResourcesState = {
  categories: [],
  search: "",
  selectedCategoryId: null,
  isLoading: true,
  statusMessage: "",
  newCategory: emptyCategoryForm,
  isCategoryFormOpen: false,
};

export function resourcesReducer(
  state: ResourcesState,
  action: ResourcesAction
): ResourcesState {
  switch (action.type) {
    case "SET_CATEGORIES": {
      const categories = sortCategories(action.payload);

      return {
        ...state,
        categories,
        selectedCategoryId: categories[0]?.id ?? null,
      };
    }

    case "SET_SEARCH":
      return {
        ...state,
        search: action.payload,
      };

    case "SET_SELECTED_CATEGORY":
      return {
        ...state,
        selectedCategoryId: action.payload,
      };

    case "SET_LOADING":
      return {
        ...state,
        isLoading: action.payload,
      };

    case "SET_STATUS_MESSAGE":
      return {
        ...state,
        statusMessage: action.payload,
      };

    case "SET_NEW_CATEGORY_FIELD":
      return {
        ...state,
        newCategory: {
          ...state.newCategory,
          [action.payload.field]: action.payload.value,
        },
      };

    case "TOGGLE_CATEGORY_FORM":
      return {
        ...state,
        isCategoryFormOpen: !state.isCategoryFormOpen,
      };

    case "CLOSE_CATEGORY_FORM":
      return {
        ...state,
        isCategoryFormOpen: false,
      };

    case "ADD_CATEGORY":
      return {
        ...state,
        categories: sortCategories([...state.categories, action.payload]),
        selectedCategoryId: action.payload.id,
        newCategory: emptyCategoryForm,
        isCategoryFormOpen: false,
        statusMessage: "Category added.",
      };

    case "UPDATE_CATEGORY":
      return {
        ...state,
        categories: sortCategories(
          state.categories.map((category) =>
            category.id === action.payload.id ? action.payload : category
          )
        ),
      };

    case "DELETE_CATEGORY": {
      const categories = state.categories.filter(
        (category) => category.id !== action.payload
      );
      const selectedCategoryId =
        state.selectedCategoryId === action.payload
          ? categories[0]?.id ?? null
          : state.selectedCategoryId;

      return {
        ...state,
        categories,
        selectedCategoryId,
        statusMessage: "Category deleted.",
      };
    }

    default:
      return state;
  }
}
