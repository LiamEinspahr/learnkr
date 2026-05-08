import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { DailyNote } from "../pages/dailynotes-page/DailyNotesPage";
import { normalizeFirestoreDates } from "./firestoreUtils";

function dailyNotesCollection(userId: string) {
  return collection(db, "users", userId, "dailyNotes");
}

function dailyNoteDoc(userId: string, noteId: number) {
  return doc(db, "users", userId, "dailyNotes", String(noteId));
}

export async function fetchDailyNotes(userId: string): Promise<DailyNote[]> {
  const snapshot = await getDocs(dailyNotesCollection(userId));

  return snapshot.docs.map((docSnap) =>
    normalizeFirestoreDates(docSnap.data() as DailyNote)
  );
}

export async function saveDailyNote(userId: string, note: DailyNote) {
  await setDoc(dailyNoteDoc(userId, note.id), note);
}

export async function updateDailyNote(userId: string, note: DailyNote) {
  await setDoc(dailyNoteDoc(userId, note.id), note);
}

export async function deleteDailyNote(userId: string, noteId: number) {
  await deleteDoc(dailyNoteDoc(userId, noteId));
}