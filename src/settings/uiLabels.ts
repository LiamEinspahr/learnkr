import {
    DEFAULT_NOTE_TYPE_LABELS,
    NOTE_TYPES,
    noteTypeLabelKey,
} from "../pages/notes-page/data/noteTypes";
import { useUiSettings } from "./uiSettingsState";

/* The renameable parts of the UI. Each has a key and a shipped default; Settings stores only the
keys you changed, so an emptied field falls back to the default.

    nav.notes        the "Notes" link in the header
    title.notes      the "Notes" heading on the Notes page
    noteType.idiom   the "Idiom" category on the Notes page (see noteTypes.ts) */
export type AppPageId =
    | "home"
    | "review"
    | "browse"
    | "notetypes"
    | "vocabulary"
    | "notes"
    | "dailynotes"
    | "categories"
    | "characters"
    | "engine"
    | "resources"
    | "settings";

export type AppPage = {
    id: AppPageId;
    path: string;
    title: string;
    /* Pages without one are not in the header (Browse and Note Types open from Review). */
    navLabel?: string;
    note?: string;
};

/* Header order. App.tsx routes each path to its page. */
export const APP_PAGES: AppPage[] = [
    { id: "home", path: "/", navLabel: "Home", title: "LearnKR" },
    { id: "review", path: "/review", navLabel: "Review", title: "Review" },
    { id: "browse", path: "/browse", title: "Browse", note: "Opened from Review" },
    { id: "notetypes", path: "/notetypes", title: "Note Types", note: "Opened from Review" },
    { id: "vocabulary", path: "/vocabulary", navLabel: "Vocabulary", title: "Vocabulary" },
    { id: "notes", path: "/notes", navLabel: "Notes", title: "Notes" },
    { id: "dailynotes", path: "/dailynotes", navLabel: "Daily Notes", title: "Daily Notes" },
    { id: "categories", path: "/categories", navLabel: "Categories", title: "Categories" },
    { id: "characters", path: "/characters", navLabel: "Characters", title: "Characters" },
    { id: "engine", path: "/engine", navLabel: "Engine", title: "Engine" },
    { id: "resources", path: "/resources", navLabel: "Resources", title: "Resources" },
    { id: "settings", path: "/settings", navLabel: "Settings", title: "Settings" },
];

export const MAX_LABEL_LENGTH = 60;

export function navLabelKey(id: AppPageId): string {
    return `nav.${id}`;
}

export function pageTitleKey(id: AppPageId): string {
    return `title.${id}`;
}

const DEFAULT_LABELS = new Map<string, string>([
    ...APP_PAGES.flatMap((page) =>
        page.navLabel ? [[navLabelKey(page.id), page.navLabel] as [string, string]] : []
    ),
    ...APP_PAGES.map((page) => [pageTitleKey(page.id), page.title] as [string, string]),
    ...NOTE_TYPES.map(
        (type) => [noteTypeLabelKey(type), DEFAULT_NOTE_TYPE_LABELS[type]] as [string, string]
    ),
]);

export function isLabelKey(key: string): boolean {
    return DEFAULT_LABELS.has(key);
}

export function getDefaultLabel(key: string): string {
    return DEFAULT_LABELS.get(key) ?? "";
}

/* The page's heading, renamed or not. Re-renders the page when the label changes. */
export function usePageTitle(id: AppPageId): string {
    const { labels } = useUiSettings();
    const key = pageTitleKey(id);
    return labels[key] ?? getDefaultLabel(key);
}

export function useNavItems(): { path: string; label: string }[] {
    const { labels } = useUiSettings();

    return APP_PAGES.flatMap((page) => {
        if (!page.navLabel) {
            return [];
        }

        return [{ path: page.path, label: labels[navLabelKey(page.id)] ?? page.navLabel }];
    });
}
