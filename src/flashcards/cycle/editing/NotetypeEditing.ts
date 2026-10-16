import { createBuiltInNotetypes } from "../../defaults/BuiltInFlashcardDefaults";
import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardField, FlashcardNotetype, FlashcardTemplate } from "../../structure/FlashcardNotetype";
import { buildMissingCards } from "../template/CardGeneration";
import { SPECIAL_FIELD_NAMES } from "../template/TemplateParser";

/* Editing a notetype: its fields, card templates and styling. The editor works on a draft copy;
nothing here touches Firestore. planNotetypeSave turns "the notetype before" and "the draft" into
the exact documents to write, which is where the consequences live — a removed template takes its
cards with it, and a new or changed template can give existing notes new cards. */

/* Short, unique within whatever list it joins. Ids are never shown, so they only need to be
stable and Firestore-safe. */
export function createEditingId(prefix: string, taken: Iterable<string> = []): string {
    const used = new Set(taken);

    for (;;) {
        const id = `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

        if (!used.has(id)) {
            return id;
        }
    }
}

/* ---------------- names ---------------- */

/* Anki's rules for field names: they appear inside {{…}}, so the characters that would end or
re-interpret a tag are not allowed, and neither is a name that collides with a special field. */
export function validateFieldName(name: string, otherNames: string[]): string | null {
    const trimmed = name.trim();

    if (trimmed === "") {
        return "A field needs a name.";
    }

    if (/[:{}"]/.test(trimmed) || /^[#^/]/.test(trimmed)) {
        return "Field names cannot contain : { } \" or start with # ^ /.";
    }

    if (SPECIAL_FIELD_NAMES.has(trimmed)) {
        return `"${trimmed}" is reserved for a special field.`;
    }

    if (otherNames.some((other) => other.trim().toLowerCase() === trimmed.toLowerCase())) {
        return `There is already a field called "${trimmed}".`;
    }

    return null;
}

export function validateTemplateName(name: string, otherNames: string[]): string | null {
    const trimmed = name.trim();

    if (trimmed === "") {
        return "A card type needs a name.";
    }

    if (otherNames.some((other) => other.trim().toLowerCase() === trimmed.toLowerCase())) {
        return `There is already a card type called "${trimmed}".`;
    }

    return null;
}

/* Every problem with a draft, so Save can refuse with a reason instead of writing a notetype whose
templates cannot be told apart. */
export function validateNotetype(notetype: FlashcardNotetype): string[] {
    const problems: string[] = [];

    if (notetype.name.trim() === "") {
        problems.push("The note type needs a name.");
    }

    if (notetype.fields.length === 0) {
        problems.push("A note type needs at least one field.");
    }

    if (notetype.templates.length === 0) {
        problems.push("A note type needs at least one card type.");
    }

    notetype.fields.forEach((field, index) => {
        const problem = validateFieldName(field.name, notetype.fields.filter((_, other) => other !== index).map((other) => other.name));

        if (problem) {
            problems.push(problem);
        }
    });

    notetype.templates.forEach((template, index) => {
        const problem = validateTemplateName(template.name, notetype.templates.filter((_, other) => other !== index).map((other) => other.name));

        if (problem) {
            problems.push(problem);
        }
    });

    return [...new Set(problems)];
}

/* ---------------- template text ---------------- */

/* Renames a field inside template text: {{Old}}, {{#Old}}, {{/Old}}, {{^Old}} and filtered forms
like {{type:Old}} or {{text:cloze:Old}}. Comments ({{!…}}) and other fields are left alone. */
export function renameFieldInTemplate(source: string, oldName: string, newName: string): string {
    return source.replace(/\{\{([\s\S]*?)\}\}/g, (whole, inner: string) => {
        const trimmed = inner.trim();

        if (trimmed.startsWith("!")) {
            return whole;
        }

        const sigil = /^[#^/]/.test(trimmed) ? trimmed[0] : "";
        const parts = trimmed.slice(sigil.length).split(":");
        const fieldName = (parts.pop() ?? "").trim();

        if (fieldName !== oldName) {
            return whole;
        }

        return `{{${sigil}${[...parts.map((part) => part.trim()), newName].join(":")}}}`;
    });
}

/* Field names a template refers to that the notetype does not have. Shown as a warning in the
template editor, since such a template renders an error on every card. */
export function findUnknownFieldReferences(source: string, fieldNames: string[]): string[] {
    const known = new Set(fieldNames);
    const unknown = new Set<string>();

    for (const match of source.matchAll(/\{\{([\s\S]*?)\}\}/g)) {
        const trimmed = match[1].trim();

        if (trimmed === "" || trimmed.startsWith("!")) {
            continue;
        }

        const withoutSigil = /^[#^/]/.test(trimmed) ? trimmed.slice(1) : trimmed;
        const fieldName = (withoutSigil.split(":").pop() ?? "").trim();

        if (fieldName !== "" && !known.has(fieldName) && !SPECIAL_FIELD_NAMES.has(fieldName)) {
            unknown.add(fieldName);
        }
    }

    return [...unknown];
}

/* ---------------- draft operations ---------------- */

/* Built-in notetypes are relied on by pages (the vocabulary table reads its fields by id, and its
review card by template id), so the fields and card types they ship with cannot be removed — only
renamed and restyled. Anything added to them later can be removed again. */
function getShippedNotetype(notetype: FlashcardNotetype): FlashcardNotetype | null {
    return notetype.isBuiltIn ? createBuiltInNotetypes(new Date(0)).find((builtIn) => builtIn.id === notetype.id) ?? null : null;
}

export function isProtectedField(notetype: FlashcardNotetype, fieldId: string): boolean {
    return getShippedNotetype(notetype)?.fields.some((field) => field.id === fieldId) ?? false;
}

export function isProtectedTemplate(notetype: FlashcardNotetype, templateId: string): boolean {
    return getShippedNotetype(notetype)?.templates.some((template) => template.id === templateId) ?? false;
}

export function renameField(notetype: FlashcardNotetype, fieldId: string, newName: string): FlashcardNotetype {
    const field = notetype.fields.find((candidate) => candidate.id === fieldId);
    const name = newName.trim();

    if (!field || field.name === name) {
        return notetype;
    }

    return {
        ...notetype,
        fields: notetype.fields.map((candidate) => (candidate.id === fieldId ? { ...candidate, name } : candidate)),
        templates: notetype.templates.map((template) => ({
            ...template,
            answerFormat: renameFieldInTemplate(template.answerFormat, field.name, name),
            questionFormat: renameFieldInTemplate(template.questionFormat, field.name, name),
        })),
    };
}

export function addField(notetype: FlashcardNotetype, name: string): FlashcardNotetype {
    const field: FlashcardField = {
        description: "",
        id: createEditingId("f", notetype.fields.map((candidate) => candidate.id)),
        name: name.trim(),
    };

    return { ...notetype, fields: [...notetype.fields, field] };
}

/* Template references to a removed field are left in place, as Anki leaves them; the template
editor flags them. Values already stored on notes are dropped the next time each note is saved. */
export function removeField(notetype: FlashcardNotetype, fieldId: string): FlashcardNotetype {
    const fields = notetype.fields.filter((field) => field.id !== fieldId);

    return {
        ...notetype,
        fields,
        sortFieldId: notetype.sortFieldId === fieldId ? fields[0]?.id ?? "" : notetype.sortFieldId,
    };
}

export function moveItem<T>(items: T[], index: number, offset: -1 | 1): T[] {
    const target = index + offset;

    if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
        return items;
    }

    const copy = [...items];

    [copy[index], copy[target]] = [copy[target], copy[index]];

    return copy;
}

/* A new card type starts as {{FirstField}} on the front with an empty back, as in Anki. An engine
notetype's new card type copies the first one instead: what usually differs between its card types
is the variations they fix, not the layout. */
export function addTemplate(notetype: FlashcardNotetype, name: string): FlashcardNotetype {
    const firstField = notetype.fields[0]?.name ?? "Front";
    const model = notetype.kind === "engine" ? notetype.templates[0] : undefined;
    const template: FlashcardTemplate = {
        answerFormat: model?.answerFormat ?? `{{FrontSide}}\n\n<hr id=answer>\n\n`,
        engineVariants: null,
        id: createEditingId("t", notetype.templates.map((candidate) => candidate.id)),
        name: name.trim(),
        questionFormat: model?.questionFormat ?? `{{${firstField}}}`,
    };

    return { ...notetype, templates: [...notetype.templates, template] };
}

export function updateTemplate(notetype: FlashcardNotetype, templateId: string, changes: Partial<Omit<FlashcardTemplate, "id">>): FlashcardNotetype {
    return {
        ...notetype,
        templates: notetype.templates.map((template) => (template.id === templateId ? { ...template, ...changes } : template)),
    };
}

export function removeTemplate(notetype: FlashcardNotetype, templateId: string): FlashcardNotetype {
    return { ...notetype, templates: notetype.templates.filter((template) => template.id !== templateId) };
}

export function nextAvailableName(base: string, taken: string[]): string {
    const lower = new Set(taken.map((name) => name.toLowerCase()));

    if (!lower.has(base.toLowerCase())) {
        return base;
    }

    for (let number = 2; ; number += 1) {
        const candidate = `${base} ${number}`;

        if (!lower.has(candidate.toLowerCase())) {
            return candidate;
        }
    }
}

/* A new notetype copied from an existing one (Anki's "Add: Clone"). Field and template ids are
kept — they only need to be unique within the notetype — so the copy's templates read the same. */
export function cloneNotetype(source: FlashcardNotetype, name: string, takenIds: string[], now: Date): FlashcardNotetype {
    return {
        ...structuredClone(source),
        createdAt: now,
        id: createEditingId("nt-", takenIds),
        isBuiltIn: false,
        kind: source.kind === "engine" ? "standard" : source.kind,
        modifiedAt: now,
        name: name.trim(),
        templates: source.templates.map((template) => ({ ...template, engineVariants: null })),
    };
}

/* ---------------- saving ---------------- */

export type NotetypeSavePlan = {
    /* Cards removed because their card type was removed. */
    deletedCardIds: string[];
    /* Cards existing notes gain from a new or changed card type. */
    newCards: FlashcardCard[];
    notetype: FlashcardNotetype;
};

/* What saving a draft writes. Existing cards are never reset: a card type that now renders empty
for some note keeps its card (Anki's "Empty Cards" is a separate, explicit clean-up). New cards
join the deck of the note's existing cards and its new-card position, so a note's siblings stay
together. */
export function planNotetypeSave(input: {
    cards: FlashcardCard[];
    defaultDeckId: string;
    draft: FlashcardNotetype;
    nextPosition: number;
    notes: FlashcardNote[];
    now: Date;
    original: FlashcardNotetype;
}): NotetypeSavePlan {
    const { draft, original } = input;
    const keptTemplateIds = new Set(draft.templates.map((template) => template.id));
    const notetypeCards = input.cards.filter((card) => card.notetypeId === original.id);
    /* Cloze cards are named by deletion number, not by template, so removing templates never
    applies to them (a cloze notetype has exactly one). */
    const deletedCardIds = draft.kind === "cloze"
        ? []
        : notetypeCards.filter((card) => !keptTemplateIds.has(card.templateId)).map((card) => card.id);
    const deleted = new Set(deletedCardIds);
    const cardsByNote = new Map<string, FlashcardCard[]>();

    for (const card of notetypeCards) {
        if (!deleted.has(card.id)) {
            cardsByNote.set(card.noteId, [...(cardsByNote.get(card.noteId) ?? []), card]);
        }
    }

    const notetype: FlashcardNotetype = { ...draft, modifiedAt: input.now };
    const newCards: FlashcardCard[] = [];
    let nextPosition = input.nextPosition;

    for (const note of input.notes) {
        if (note.notetypeId !== original.id) {
            continue;
        }

        const existingCards = cardsByNote.get(note.id) ?? [];
        const anchor = existingCards[0];
        const built = buildMissingCards({
            deckId: anchor?.deckId ?? input.defaultDeckId,
            existingCards,
            nextPosition: anchor ? Math.min(...existingCards.map((card) => card.position)) : nextPosition,
            note,
            notetype,
            now: input.now,
        });

        if (!anchor) {
            nextPosition = built.nextPosition;
        }

        newCards.push(...built.cards);
    }

    return { deletedCardIds, newCards, notetype };
}

/* Notes and cards that go with a notetype when it is deleted. */
export function collectNotetypeContents(notetypeId: string, notes: FlashcardNote[], cards: FlashcardCard[]): { cardIds: string[]; noteIds: string[] } {
    return {
        cardIds: cards.filter((card) => card.notetypeId === notetypeId).map((card) => card.id),
        noteIds: notes.filter((note) => note.notetypeId === notetypeId).map((note) => note.id),
    };
}
