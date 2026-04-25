import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { VocabWord } from "../types/VocabWord";
import { normalizeFirestoreDates } from "./firestoreUtils";

function vocabularyCollection(userId: string) {
  return collection(db, "users", userId, "vocabularyWords");
}

function vocabularyDoc(userId: string, wordId: number) {
  return doc(db, "users", userId, "vocabularyWords", String(wordId));
}

export async function fetchVocabularyWords(
  userId: string
): Promise<VocabWord[]> {
  const snapshot = await getDocs(vocabularyCollection(userId));

  return snapshot.docs.map((docSnap) =>
    normalizeFirestoreDates(docSnap.data() as VocabWord)
  );
}

export async function saveVocabularyWord(userId: string, word: VocabWord) {
  await setDoc(vocabularyDoc(userId, word.id), word);
}

export async function updateVocabularyWord(userId: string, word: VocabWord) {
  await setDoc(vocabularyDoc(userId, word.id), word);
}

export async function deleteVocabularyWords(userId: string, wordIds: number[]) {
  await Promise.all(
    wordIds.map((wordId) => deleteDoc(vocabularyDoc(userId, wordId)))
  );
}