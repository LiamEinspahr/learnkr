import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import type { Note } from "../types/notes/Note";
import { normalizeFirestoreDates } from "./firestoreUtils";

function notesCollection(userId: string) {
  return collection(db, "users", userId, "notes");
}

function noteDoc(userId: string, noteId: number) {
  return doc(db, "users", userId, "notes", String(noteId));
}

export async function fetchNotes(userId: string): Promise<Note[]> {
  const snapshot = await getDocs(notesCollection(userId));

  return snapshot.docs.map((docSnap) =>
    normalizeFirestoreDates(docSnap.data() as Note)
  );
}

export async function saveNote(userId: string, note: Note) {
  await setDoc(noteDoc(userId, note.id), note);
}

export async function updateNote(userId: string, note: Note) {
  await setDoc(noteDoc(userId, note.id), note);
}

export async function deleteNotes(userId: string, noteIds: number[]) {
  await Promise.all(
    noteIds.map((noteId) => deleteDoc(noteDoc(userId, noteId)))
  );
}