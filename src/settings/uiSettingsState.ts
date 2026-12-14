import { useSyncExternalStore } from "react";

/* The user's theme and label overrides. Only changed values are stored: a color or label that is
missing here falls back to the shipped default.

    colors: { surface: "#14141c" }          sets --surface on <html>
    labels: { "nav.notes": "노트" }          renames the Notes header link

This module has no Firebase or catalog imports on purpose: noteTypes.ts reads label overrides from
it, and that file is also bundled by the test suites. Loading and saving live in uiSettingsSync.ts. */
export type UiSettings = {
    colors: Record<string, string>;
    labels: Record<string, string>;
};

export const EMPTY_UI_SETTINGS: UiSettings = { colors: {}, labels: {} };

let current: UiSettings = EMPTY_UI_SETTINGS;
const listeners = new Set<() => void>();
const appliedColorNames = new Set<string>();

export function getUiSettings(): UiSettings {
    return current;
}

export function subscribeUiSettings(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/* Replaces the settings, repaints the CSS variables and re-renders every subscriber. */
export function replaceUiSettings(next: UiSettings) {
    current = next;
    applyThemeColors(next.colors);
    listeners.forEach((listener) => listener());
}

export function useUiSettings(): UiSettings {
    return useSyncExternalStore(subscribeUiSettings, getUiSettings, getUiSettings);
}

export function getLabelOverride(key: string): string | undefined {
    return current.labels[key];
}

/* Inline custom properties on <html> win over the :root rules in index.css, and removing one
brings the stylesheet's value back, so a reset needs no knowledge of the shipped colors. */
function applyThemeColors(colors: Record<string, string>) {
    if (typeof document === "undefined") {
        return;
    }

    const rootStyle = document.documentElement.style;

    for (const name of appliedColorNames) {
        if (!(name in colors)) {
            rootStyle.removeProperty(`--${name}`);
            appliedColorNames.delete(name);
        }
    }

    for (const [name, value] of Object.entries(colors)) {
        rootStyle.setProperty(`--${name}`, value);
        appliedColorNames.add(name);
    }
}
