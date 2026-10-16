import { buildAnkiExport } from "../flashcards/anki/AnkiExportMapping";
import type { AnkiExportOptions } from "../flashcards/anki/AnkiExportMapping";
import { buildAnkiImportPlan } from "../flashcards/anki/AnkiImportMapping";
import type { AnkiImportOptions, AnkiImportStatistics } from "../flashcards/anki/AnkiImportMapping";
import { renameMediaReferences } from "../flashcards/anki/AnkiMediaReferences";
import { readAnkiPackage } from "../flashcards/anki/AnkiPackageReader";
import { writeAnkiPackage } from "../flashcards/anki/AnkiPackageWriter";
import { fetchReviewLog, getFlashcardCollection, saveFlashcardChanges } from "./flashcardService";
import { downloadMediaFile, uploadMediaFile } from "./mediaService";

/* Anki import and export, end to end: package file ↔ Firestore documents + Storage media.
The format work is in src/flashcards/anki/ (pure, no Firebase); this module only sequences it. */

export type AnkiImportResult = AnkiImportStatistics & {
    mediaFailed: string[];
    mediaMissingFromPackage: number;
    /* Already in Storage with identical content (a re-import), so not uploaded again. */
    mediaReused: number;
    mediaUploaded: number;
};

export async function importAnkiPackageFile(
    userId: string,
    bytes: Uint8Array,
    options: AnkiImportOptions,
    onProgress: (message: string) => void = () => {}
): Promise<AnkiImportResult> {
    onProgress("Reading the Anki package…");
    const ankiPackage = await readAnkiPackage(bytes);

    onProgress("Comparing with your flashcards…");
    const existing = await getFlashcardCollection(userId);
    const plan = buildAnkiImportPlan(ankiPackage.collection, existing, options);

    /* Media: only files a note or template actually references. A failed upload (for example,
    Storage not enabled yet) does not stop the import — the cards still arrive, and the result
    lists what is missing so it can be re-imported later; re-importing skips everything already
    saved. */
    const available = new Set(ankiPackage.mediaNames);
    const wanted = plan.mediaNames.filter((name) => available.has(name));
    const renames = new Map<string, string>();
    const mediaFailed: string[] = [];
    let mediaUploaded = 0;
    let mediaReused = 0;

    for (const [index, name] of wanted.entries()) {
        onProgress(`Uploading media ${index + 1} of ${wanted.length}…`);

        try {
            const data = await ankiPackage.readMedia(name);

            if (!data) {
                mediaFailed.push(name);
                continue;
            }

            const stored = await uploadMediaFile(userId, name, data);

            if (stored.name !== name) {
                renames.set(name, stored.name);
            }

            if (stored.uploaded) {
                mediaUploaded += 1;
            } else {
                mediaReused += 1;
            }
        } catch (error) {
            console.error(`Failed to upload media "${name}":`, error);
            mediaFailed.push(name);
        }
    }

    const notes = plan.notes.map((note) => ({
        ...note,
        fields: Object.fromEntries(Object.entries(note.fields).map(([id, value]) => [id, renameMediaReferences(value, renames)])),
    }));
    const notetypes = plan.notetypes.map((notetype) => ({
        ...notetype,
        templates: notetype.templates.map((template) => ({
            ...template,
            answerFormat: renameMediaReferences(template.answerFormat, renames),
            questionFormat: renameMediaReferences(template.questionFormat, renames),
        })),
    }));

    await saveFlashcardChanges(
        userId,
        { cards: plan.cards, deckConfigs: plan.deckConfigs, decks: plan.decks, notes, notetypes, reviewLogEntries: plan.reviewLogEntries },
        { onProgress: (written, total) => onProgress(`Saving ${written} of ${total}…`) }
    );

    return {
        ...plan.statistics,
        mediaFailed,
        mediaMissingFromPackage: plan.mediaNames.length - wanted.length,
        mediaReused,
        mediaUploaded,
    };
}

export type AnkiExportResult = {
    bytes: Uint8Array;
    cardCount: number;
    fileName: string;
    mediaFiles: number;
    missingMedia: string[];
    noteCount: number;
    skippedEngineCards: number;
    skippedQuizCards: number;
};

export async function exportAnkiPackageFile(
    userId: string,
    options: AnkiExportOptions,
    onProgress: (message: string) => void = () => {}
): Promise<AnkiExportResult> {
    onProgress("Loading flashcards…");
    const collection = await getFlashcardCollection(userId);
    const reviewLog = options.withScheduling ? await fetchReviewLog(userId) : [];
    const data = buildAnkiExport({ ...collection, reviewLog }, options);
    const result = await writeAnkiPackage(data, (name) => downloadMediaFile(userId, name), onProgress);
    const deckName = options.deckId ? collection.decks.find((deck) => deck.id === options.deckId)?.name ?? "Deck" : "All Decks";

    return {
        bytes: result.bytes,
        cardCount: data.cards.length,
        fileName: `${deckName.replace(/::/g, "__").replace(/[\\/:*?"<>|]/g, "_")}.apkg`,
        mediaFiles: result.mediaFiles,
        missingMedia: result.missingMedia,
        noteCount: data.notes.length,
        skippedEngineCards: data.skippedEngineNotes,
        skippedQuizCards: data.skippedQuizCards,
    };
}
