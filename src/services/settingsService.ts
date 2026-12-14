import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import type { UiSettings } from "../settings/uiSettingsState";

/* One document, users/{uid}/settings/ui, holding only the colors and labels you changed. */
function uiSettingsDoc(userId: string) {
  return doc(db, "users", userId, "settings", "ui");
}

/* Returns the stored document as-is (or null if there is none); the caller checks its shape. */
export async function fetchUiSettings(userId: string): Promise<unknown> {
  const snapshot = await getDoc(uiSettingsDoc(userId));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function saveUiSettings(userId: string, settings: UiSettings) {
  await setDoc(uiSettingsDoc(userId), {
    colors: settings.colors,
    labels: settings.labels,
    updatedAt: new Date(),
  });
}
