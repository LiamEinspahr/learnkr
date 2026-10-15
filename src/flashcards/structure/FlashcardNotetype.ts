import type { EngineVariantSelection } from "../../engine/structure/engine-variant/EngineVariant";

/* What a flashcard is made from, borrowed from Anki: a notetype declares fields and card
templates, a note fills the fields in, and one card is generated per template. Scheduling lives
on the card, so nothing in this file knows about review dates.

The third kind is LearnKR's own. An engine notetype's fields are not typed in by hand — they are
produced by the sentence engine each time a card is shown — so the same templates, styling and
scheduler work for generated sentences without a parallel system. */
export type FlashcardNotetypeKind = "standard" | "cloze" | "engine";

/* Fields are referenced by id everywhere except inside template text, which uses the display
name the way Anki templates do ({{Korean}}). The id is what lets a field be renamed or
reordered without rewriting every note that uses it. */
export type FlashcardField = {
    description: string;
    id: string;
    name: string;
};

export type FlashcardTemplate = {
    answerFormat: string;
    /* Engine notetypes only: variant values this template forces, e.g. { tense: "past" }.
    Each template becomes its own card with its own schedule, which is how "present tense is
    solid, past keeps slipping" shows up as two different review histories. Null means the
    engine rolls every axis itself. */
    engineVariants: EngineVariantSelection | null;
    id: string;
    name: string;
    questionFormat: string;
};

export type FlashcardNotetype = {
    createdAt: Date;
    css: string;
    fields: FlashcardField[];
    id: string;
    /* Built-in notetypes are created by the app and relied on by pages (the vocabulary table
    reads the vocabulary notetype by id), so the editor must not let them be deleted. */
    isBuiltIn: boolean;
    kind: FlashcardNotetypeKind;
    modifiedAt: Date;
    name: string;
    /* Which field the browser and the vocabulary table sort and search by. */
    sortFieldId: string;
    templates: FlashcardTemplate[];
};

/* Engine cards are left out of Anki exports entirely. Real Anki cannot run the engine, and a
frozen snapshot of one generated sentence would misrepresent what the card is. */
export function isNotetypeExportable(notetype: FlashcardNotetype): boolean {
    return notetype.kind !== "engine";
}

export function findFieldById(
    notetype: FlashcardNotetype,
    fieldId: string
): FlashcardField | null {
    return notetype.fields.find((field) => field.id === fieldId) ?? null;
}

export function findTemplateById(
    notetype: FlashcardNotetype,
    templateId: string
): FlashcardTemplate | null {
    return notetype.templates.find((template) => template.id === templateId) ?? null;
}
