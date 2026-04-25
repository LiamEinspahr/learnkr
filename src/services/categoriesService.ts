import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { Category } from "../pages/categories-page/reducer/CategoriesPageState";
import { normalizeFirestoreDates } from "./firestoreUtils";

function categoriesCollection(userId: string) {
  return collection(db, "users", userId, "categories");
}

function categoryDoc(userId: string, categoryId: number) {
  return doc(db, "users", userId, "categories", String(categoryId));
}

export async function fetchCategories(userId: string): Promise<Category[]> {
  const snapshot = await getDocs(categoriesCollection(userId));

  return snapshot.docs.map((docSnap) =>
    normalizeFirestoreDates(docSnap.data() as Category)
  );
}

export async function saveCategory(userId: string, category: Category) {
  await setDoc(categoryDoc(userId, category.id), category);
}

export async function updateCategory(userId: string, category: Category) {
  await setDoc(categoryDoc(userId, category.id), category);
}

export async function deleteCategory(userId: string, categoryId: number) {
  await deleteDoc(categoryDoc(userId, categoryId));
}