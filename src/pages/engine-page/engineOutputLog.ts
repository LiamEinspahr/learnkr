import type { EngineOutputSlotDetail } from "../../engine/structure/engine-output/EngineOutputSlotDetail";
import type { EngineVariantSelection } from "../../engine/structure/engine-variant/EngineVariant";

/* The recent-outputs list, as data rather than as rendered rows.

An output is a record of one generation, so unlike the config it is never imported: reading a
sentence back in would not reproduce the roll that made it. Export is therefore one direction
only, and the file exists to be pasted somewhere it can be read — which is why every id-shaped
field is written out alongside the text it produced instead of being resolved to a label.

The entry is deliberately the practice panel's own view minus its UI state, so what is exported
is exactly what is on screen. */

export const OUTPUT_LOG_FILE_STAMP = "learnkrEngineOutputLog";
export const OUTPUT_LOG_FILE_VERSION = 1;

export type EngineOutputLogEntry = {
    id: string;
    patternId: string;
    /* The pattern's construction type as it stood when this was generated. Snapshotted rather
    than looked up on read, since the pattern can be edited or deleted afterwards. */
    constructionType: string;
    korean: string;
    english: string;
    isComplete: boolean;
    activeVariants: EngineVariantSelection;
    slotDetails: EngineOutputSlotDetail[];
};

export type EngineOutputLogFile = {
    [OUTPUT_LOG_FILE_STAMP]: number;
    exportedAt: string;
    outputCount: number;
    outputs: EngineOutputLogEntry[];
};

/* Fields are picked one by one rather than spread. The entries handed in are the live view
objects, which also carry the practice panel's hide state, and spreading would quietly publish
which sentence was being drilled as part of the export. */
export function buildOutputLogFile(entries: EngineOutputLogEntry[]): EngineOutputLogFile {
    return {
        [OUTPUT_LOG_FILE_STAMP]: OUTPUT_LOG_FILE_VERSION,
        exportedAt: new Date().toISOString(),
        outputCount: entries.length,
        outputs: entries.map((entry) => ({
            id: entry.id,
            patternId: entry.patternId,
            constructionType: entry.constructionType,
            korean: entry.korean,
            english: entry.english,
            isComplete: entry.isComplete,
            activeVariants: entry.activeVariants,
            slotDetails: entry.slotDetails.map((detail) => ({ ...detail })),
        })),
    };
}

export function stringifyOutputLogFile(file: EngineOutputLogFile): string {
    return JSON.stringify(file, null, 2);
}
