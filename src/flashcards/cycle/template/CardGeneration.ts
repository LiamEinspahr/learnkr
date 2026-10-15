import { createNewCard } from "../../structure/FlashcardCard";
import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype, FlashcardTemplate } from "../../structure/FlashcardNotetype";
import { doesQuestionHaveContent, getClozeFieldNames, getClozeNumbers } from "./TemplateParser";

/* Which cards a note should have. Returns template ids; the caller decides which already exist.

Cloze notes are the exception to "one card per template": a cloze notetype has one template, and
the note gets one card per cloze number in its text. Those cards are given template ids of the
form "c1", "c2"… so a card id still says which deletion it tests. */
export function getTemplateIdsToGenerate(notetype: FlashcardNotetype, note: FlashcardNote): string[] {
    if (notetype.kind === "engine") {
        /* An engine card's content is generated at review time, so there is nothing to check for
        emptiness — every template is a card. Whether the engine can actually serve it is a
        separate, live question (EngineCardAvailability), not a reason to never create it. */
        return notetype.templates.map((template) => template.id);
    }

    const fieldsByName = getFieldsByName(notetype, note);

    if (notetype.kind === "cloze") {
        const template = notetype.templates[0];

        if (!template) {
            return [];
        }

        const clozeNumbers = new Set<number>();

        for (const fieldName of getClozeFieldNames(template.questionFormat)) {
            for (const clozeNumber of getClozeNumbers(fieldsByName[fieldName] ?? "")) {
                clozeNumbers.add(clozeNumber);
            }
        }

        return [...clozeNumbers].sort((a, b) => a - b).map((clozeNumber) => `c${clozeNumber}`);
    }

    return notetype.templates
        .filter((template) => doesQuestionHaveContent(template.questionFormat, fieldsByName))
        .map((template) => template.id);
}

/* Template text addresses fields by name; notes store them by id. */
export function getFieldsByName(notetype: FlashcardNotetype, note: FlashcardNote): Record<string, string> {
    const fieldsByName: Record<string, string> = {};

    for (const field of notetype.fields) {
        fieldsByName[field.name] = note.fields[field.id] ?? "";
    }

    return fieldsByName;
}

/* The template a card renders with. Cloze cards all share the notetype's single template. */
export function getTemplateForCard(notetype: FlashcardNotetype, card: FlashcardCard): FlashcardTemplate | null {
    if (notetype.kind === "cloze") {
        return notetype.templates[0] ?? null;
    }

    return notetype.templates.find((template) => template.id === card.templateId) ?? null;
}

/* New cards for whatever the note is missing. Existing cards are never touched or recreated, so
editing a note can add cards but never resets one's schedule. Positions are handed out from
nextPosition upwards; the caller stores the returned value for the next note. */
export function buildMissingCards(input: {
    deckId: string;
    existingCards: FlashcardCard[];
    nextPosition: number;
    note: FlashcardNote;
    notetype: FlashcardNotetype;
    now: Date;
}): { cards: FlashcardCard[]; nextPosition: number } {
    const existingTemplateIds = new Set(input.existingCards.map((card) => card.templateId));
    const cards: FlashcardCard[] = [];
    let position = input.nextPosition;

    for (const templateId of getTemplateIdsToGenerate(input.notetype, input.note)) {
        if (existingTemplateIds.has(templateId)) {
            continue;
        }

        cards.push(createNewCard({
            deckId: input.deckId,
            noteId: input.note.id,
            notetypeId: input.notetype.id,
            now: input.now,
            position,
            templateId,
        }));
    }

    if (cards.length > 0) {
        position += 1;
    }

    return { cards, nextPosition: position };
}
