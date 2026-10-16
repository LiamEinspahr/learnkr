import { extractMediaReferences } from "../../anki/AnkiMediaReferences";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype } from "../../structure/FlashcardNotetype";

/* Anki's Check Media: compare the files in storage with the files notes and templates refer to.

- missing: referenced, but no such file is stored — the card shows a broken picture or silence;
- unused: stored, but nothing refers to it — safe to delete.

As in Anki, a file whose name starts with "_" is never reported unused: that prefix is the
convention for files a template loads itself (fonts in CSS, scripts), which reference scanning
cannot see. Names are compared in NFC, the form uploads are stored in. */

export type MediaCheckResult = {
    /* Filename → how many notes refer to it. */
    missing: Array<{ name: string; noteCount: number }>;
    referencedCount: number;
    storedCount: number;
    unused: string[];
};

export function checkMedia(input: { notes: FlashcardNote[]; notetypes: FlashcardNotetype[]; storedNames: string[] }): MediaCheckResult {
    const noteCounts = new Map<string, number>();
    const referenced = new Set<string>();

    for (const note of input.notes) {
        const names = new Set(Object.values(note.fields).flatMap((value) => extractMediaReferences(value)).map((name) => name.normalize("NFC")));

        for (const name of names) {
            referenced.add(name);
            noteCounts.set(name, (noteCounts.get(name) ?? 0) + 1);
        }
    }

    for (const notetype of input.notetypes) {
        for (const template of notetype.templates) {
            for (const name of [...extractMediaReferences(template.questionFormat), ...extractMediaReferences(template.answerFormat)]) {
                referenced.add(name.normalize("NFC"));
            }
        }
    }

    const stored = new Set(input.storedNames.map((name) => name.normalize("NFC")));

    return {
        missing: [...referenced]
            .filter((name) => !stored.has(name))
            .sort((a, b) => a.localeCompare(b))
            .map((name) => ({ name, noteCount: noteCounts.get(name) ?? 0 })),
        referencedCount: referenced.size,
        storedCount: stored.size,
        unused: [...stored].filter((name) => !referenced.has(name) && !name.startsWith("_")).sort((a, b) => a.localeCompare(b)),
    };
}
