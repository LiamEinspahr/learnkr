import { useSyncExternalStore } from "react";
import { auth } from "../lib/firebase";
import { fetchUiSettings, saveUiSettings } from "../services/settingsService";
import { isThemeColorName, normalizeHexColor } from "./themeColors";
import { MAX_LABEL_LENGTH, isLabelKey } from "./uiLabels";
import {
    EMPTY_UI_SETTINGS,
    getUiSettings,
    replaceUiSettings,
    type UiSettings,
} from "./uiSettingsState";

/* Firestore (users/{uid}/settings/ui) is the source of truth and follows you across devices. A
copy in localStorage is painted before sign-in finishes, so a reload does not flash the shipped
colors for the moment it takes Firestore to answer. Edits apply at once and are saved shortly
after the last one, so dragging a color picker writes once rather than on every step. */
const CACHE_KEY = "learnkr.uiSettings";
const SAVE_DELAY_MS = 600;

export type SaveStatus =
    | { state: "idle" }
    | { state: "pending" }
    | { state: "saved" }
    | { state: "error"; message: string };

let saveStatus: SaveStatus = { state: "idle" };
const statusListeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let saveGeneration = 0;
let editedSinceLoadStarted = false;

/* Keeps only known names, valid colors and non-empty labels, so a stale or hand-edited document
cannot set arbitrary CSS or resurrect a label key that no longer exists. */
export function sanitizeUiSettings(raw: unknown): UiSettings {
    if (!raw || typeof raw !== "object") {
        return EMPTY_UI_SETTINGS;
    }

    const { colors, labels } = raw as { colors?: unknown; labels?: unknown };
    const result: UiSettings = { colors: {}, labels: {} };

    if (colors && typeof colors === "object") {
        for (const [name, value] of Object.entries(colors)) {
            const hex = typeof value === "string" ? normalizeHexColor(value) : null;

            if (hex && isThemeColorName(name)) {
                result.colors[name] = hex;
            }
        }
    }

    if (labels && typeof labels === "object") {
        for (const [key, value] of Object.entries(labels)) {
            const text = typeof value === "string" ? value.trim().slice(0, MAX_LABEL_LENGTH) : "";

            if (text && isLabelKey(key)) {
                result.labels[key] = text;
            }
        }
    }

    return result;
}

/* Call once before the first render. */
export function restoreCachedUiSettings() {
    try {
        const cached = localStorage.getItem(CACHE_KEY);

        if (cached) {
            replaceUiSettings(sanitizeUiSettings(JSON.parse(cached)));
        }
    } catch {
        // A broken cache only costs the head start; Firestore still loads.
    }
}

/* Call after sign-in. Edits made while the request is out win over what it brings back. */
export async function loadUiSettings(userId: string) {
    editedSinceLoadStarted = false;
    const stored = await fetchUiSettings(userId);

    if (editedSinceLoadStarted) {
        return;
    }

    const settings = sanitizeUiSettings(stored);
    replaceUiSettings(settings);
    writeCache(settings);
}

export function updateUiSettings(update: (current: UiSettings) => UiSettings) {
    editedSinceLoadStarted = true;
    const next = update(getUiSettings());
    replaceUiSettings(next);
    writeCache(next);
    scheduleSave();
}

export function useSaveStatus(): SaveStatus {
    return useSyncExternalStore(subscribeSaveStatus, getSaveStatus, getSaveStatus);
}

function getSaveStatus(): SaveStatus {
    return saveStatus;
}

function subscribeSaveStatus(listener: () => void): () => void {
    statusListeners.add(listener);
    return () => {
        statusListeners.delete(listener);
    };
}

function setSaveStatus(next: SaveStatus) {
    saveStatus = next;
    statusListeners.forEach((listener) => listener());
}

function writeCache(settings: UiSettings) {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
    } catch {
        // Private mode or a full quota: Firestore still has it.
    }
}

function scheduleSave() {
    setSaveStatus({ state: "pending" });
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        saveTimer = undefined;
        void saveNow();
    }, SAVE_DELAY_MS);
}

/* Writes queue in order in the Firestore SDK, so the last save always lands last. Only the
newest save reports its outcome, and only when no further edit is already waiting. */
async function saveNow() {
    const generation = ++saveGeneration;
    const user = auth.currentUser;

    if (!user) {
        setSaveStatus({ state: "error", message: "Not signed in; changes are kept on this device only." });
        return;
    }

    try {
        await saveUiSettings(user.uid, getUiSettings());

        if (generation === saveGeneration && saveTimer === undefined) {
            setSaveStatus({ state: "saved" });
        }
    } catch (error) {
        console.error("Failed to save settings:", error);

        if (generation === saveGeneration) {
            const message = error instanceof Error ? error.message : String(error);
            setSaveStatus({ state: "error", message });
        }
    }
}
