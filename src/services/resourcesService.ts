import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { ResourceCategory } from "../types/ResourceCategory";
import { normalizeFirestoreDates } from "./firestoreUtils";

function resourcesCollection(userId: string) {
  return collection(db, "users", userId, "resourceCategories");
}

function resourceCategoryDoc(userId: string, categoryId: number) {
  return doc(db, "users", userId, "resourceCategories", String(categoryId));
}

export async function fetchResourceCategories(
  userId: string
): Promise<ResourceCategory[]> {
  const snapshot = await getDocs(resourcesCollection(userId));

  return snapshot.docs
    .map((docSnap) =>
      normalizeFirestoreDates(docSnap.data() as ResourceCategory)
    )
    .sort((first, second) => first.name.localeCompare(second.name));
}

export async function saveResourceCategory(
  userId: string,
  category: ResourceCategory
) {
  await setDoc(resourceCategoryDoc(userId, category.id), category);
}

export async function updateResourceCategory(
  userId: string,
  category: ResourceCategory
) {
  await setDoc(resourceCategoryDoc(userId, category.id), category);
}

export async function deleteResourceCategory(
  userId: string,
  categoryId: number
) {
  await deleteDoc(resourceCategoryDoc(userId, categoryId));
}
