import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { PatternLabWord } from "../types/PatternLabWord";
import { normalizeFirestoreDates } from "./firestoreUtils";

function patternLabCollection(userId: string) {
  return collection(db, "users", userId, "patternLabWords");
}

function patternLabDoc(userId: string, wordId: string) {
  return doc(db, "users", userId, "patternLabWords", wordId);
}

export async function fetchPatternLabWords(
  userId: string
): Promise<PatternLabWord[]> {
  const snapshot = await getDocs(patternLabCollection(userId));

  return snapshot.docs.map((docSnap) =>
    normalizeFirestoreDates(docSnap.data() as PatternLabWord)
  );
}

export async function savePatternLabWord(userId: string, word: PatternLabWord) {
  await setDoc(patternLabDoc(userId, word.id), word);
}

export async function updatePatternLabWord(userId: string, word: PatternLabWord) {
  await setDoc(patternLabDoc(userId, word.id), word);
}

export async function deletePatternLabWord(userId: string, wordId: string) {
  await deleteDoc(patternLabDoc(userId, wordId));
}
