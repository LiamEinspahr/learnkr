import type { EngineVariantSelection } from "../../engine/structure/engine-variant/EngineVariant";

/* What an engine note asks the sentence engine for. It stores instructions, never a sentence:
a fresh sentence is generated every time one of its cards is shown, which is the point — the
card trains the pattern, not one particular sentence built from it. */
export type EngineCardInstructions = {
    /* Optional context filter. Null means the engine's own "no profile" behaviour. */
    generationProfileId: string | null;
    patternId: string;
    /* Variant values every card of this note shares. A template's own engineVariants are
    applied on top, so a note can pin speech level while its templates split by tense. */
    pinnedVariants: EngineVariantSelection;
};

export type FlashcardNote = {
    createdAt: Date;
    /* Present only on notes of an engine notetype. Kept as one nullable field rather than a
    second note type so every note shares one Firestore shape and one service. */
    engineInstructions: EngineCardInstructions | null;
    /* Field values keyed by field id (see FlashcardField). Engine notes may leave this empty;
    anything stored here is shown alongside the generated output, e.g. a study hint. */
    fields: Record<string, string>;
    /* Anki's globally unique note id. Kept for notes imported from Anki, so importing the same deck
    again updates notes instead of duplicating them, and an export carries the same identity back.
    Notes created in LearnKR have none; export derives a stable one from the note id. */
    guid?: string;
    id: string;
    modifiedAt: Date;
    notetypeId: string;
    tags: string[];
};

export function getFieldValue(note: FlashcardNote, fieldId: string): string {
    return note.fields[fieldId] ?? "";
}
