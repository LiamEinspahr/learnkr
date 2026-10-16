import DOMPurify from "dompurify";
import { renameMediaReferences } from "../../flashcards/anki/AnkiMediaReferences";
import { escapeHtml } from "../../flashcards/cycle/template/TemplateRenderer";
import { getMediaUrl, guessContentType, uploadMediaFile } from "../../services/mediaService";

/* Field HTML in the editor. Notes store media by bare filename (the Anki form); the editor shows
the same HTML with filenames swapped for Storage URLs, and swaps them back on every edit.

The editor is part of the app itself, not the sandboxed card frame, so field HTML is sanitized
before it is shown there — an imported deck's field could otherwise run script with this app's
sign-in. A field that sanitizing would change (it holds script or event handlers) opens as plain
HTML source instead, so editing it can never silently strip what the card relies on. */

export type FieldDisplay = { html: string; isSafeForRichEditing: boolean };

export function toDisplayHtml(storedHtml: string, urlsByName: Map<string, string>): FieldDisplay {
    const resolved = renameMediaReferences(storedHtml, urlsByName);
    const html = DOMPurify.sanitize(resolved);

    return { html, isSafeForRichEditing: DOMPurify.removed.length === 0 };
}

export function toStoredHtml(displayHtml: string, urlsByName: Map<string, string>): string {
    const namesByUrl = new Map([...urlsByName].map(([name, url]) => [url, name]));

    return renameMediaReferences(displayHtml, namesByUrl);
}

/* What a file becomes in a field: pictures are images, everything else plays as [sound:…], which
is also how Anki embeds video. */
export function buildMediaMarkup(name: string, displayUrl: string | null): { html: string; text: string | null } {
    if (guessContentType(name).startsWith("image/")) {
        return { html: `<img src="${escapeHtml(displayUrl ?? name).replace(/"/g, "&quot;")}">`, text: null };
    }

    return { html: "", text: `[sound:${name}]` };
}

export type StoredMedia = { name: string; url: string | null };

export async function uploadFieldMedia(userId: string, file: File | Blob, name: string): Promise<StoredMedia> {
    const stored = await uploadMediaFile(userId, name, new Uint8Array(await file.arrayBuffer()));

    return { name: stored.name, url: await getMediaUrl(userId, stored.name) };
}

/* Pasted screenshots arrive named "image.png"; giving them a timestamped name keeps one paste from
being mistaken for another when they are compared by name. */
export function nameForPastedFile(file: File): string {
    if (file.name && file.name !== "image.png") {
        return file.name;
    }

    const extension = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "png";

    return `paste-${timestamp()}.${extension}`;
}

export function timestamp(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");

    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/* The best audio container the browser can record: Chromium records WebM/Opus, Firefox Ogg/Opus,
Safari MP4/AAC. All three play in the review screen. */
export function pickRecordingFormat(): { extension: string; mimeType: string } | null {
    if (typeof MediaRecorder === "undefined") {
        return null;
    }

    const candidates = [
        { extension: "webm", mimeType: "audio/webm;codecs=opus" },
        { extension: "ogg", mimeType: "audio/ogg;codecs=opus" },
        { extension: "m4a", mimeType: "audio/mp4" },
        { extension: "webm", mimeType: "audio/webm" },
    ];

    return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate.mimeType)) ?? null;
}
