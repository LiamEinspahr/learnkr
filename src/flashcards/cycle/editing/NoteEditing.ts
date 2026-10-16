import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype } from "../../structure/FlashcardNotetype";
import { buildMissingCards } from "../template/CardGeneration";
import { getClozeNumbers } from "../template/TemplateParser";
import { stripHtml } from "../template/TemplateRenderer";
import { createEditingId } from "./NotetypeEditing";

/* Adding and editing notes: what the note editor saves, the cards a note gains, and the small
checks Anki's editor makes (duplicates, the next cloze number). Pure; the page saves the result. */

/* New-card order continues after the highest position in use, so a note added today is introduced
after everything already waiting. */
export function getNextCardPosition(cards: FlashcardCard[]): number {
    let highest = -1;

    for (const card of cards) {
        highest = Math.max(highest, card.position);
    }

    return highest + 1;
}

/* Tags as Anki stores them: space-separated, no duplicates (ignoring case), order kept. */
export function parseTags(text: string): string[] {
    const seen = new Set<string>();
    const tags: string[] = [];

    for (const tag of text.split(/\s+/)) {
        if (tag !== "" && !seen.has(tag.toLowerCase())) {
            seen.add(tag.toLowerCase());
            tags.push(tag);
        }
    }

    return tags;
}

/* The note the editor is about to save. Only the notetype's current fields are written: a value
left over from a field that has since been removed is dropped here, the first time the note is
saved after the removal. */
export function buildEditedNote(input: {
    existing: FlashcardNote | null;
    notetype: FlashcardNotetype;
    now: Date;
    tags: string[];
    takenNoteIds?: Iterable<string>;
    values: Record<string, string>;
}): FlashcardNote {
    const fields: Record<string, string> = {};

    for (const field of input.notetype.fields) {
        fields[field.id] = input.values[field.id] ?? "";
    }

    if (input.existing) {
        return { ...input.existing, fields, modifiedAt: input.now, notetypeId: input.notetype.id, tags: input.tags };
    }

    return {
        createdAt: input.now,
        engineInstructions: null,
        fields,
        id: createEditingId("n", input.takenNoteIds ?? []),
        modifiedAt: input.now,
        notetypeId: input.notetype.id,
        tags: input.tags,
    };
}

/* Cards the note gains from this save. Editing never removes or resets a card, matching Anki: a
card whose front became empty stays until it is cleaned up deliberately. A new note's cards go to
the chosen deck; an existing note's new cards join its other cards. */
export function planNoteSave(input: {
    cards: FlashcardCard[];
    deckId: string;
    note: FlashcardNote;
    notetype: FlashcardNotetype;
    now: Date;
}): { newCards: FlashcardCard[]; wouldHaveNoCards: boolean } {
    const existingCards = input.cards.filter((card) => card.noteId === input.note.id);
    const anchor = existingCards[0];
    const { cards } = buildMissingCards({
        deckId: anchor?.deckId ?? input.deckId,
        existingCards,
        nextPosition: anchor ? Math.min(...existingCards.map((card) => card.position)) : getNextCardPosition(input.cards),
        note: input.note,
        notetype: input.notetype,
        now: input.now,
    });

    return { newCards: cards, wouldHaveNoCards: existingCards.length === 0 && cards.length === 0 };
}

function normalizeForDuplicateCheck(html: string): string {
    return stripHtml(html).normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

/* Anki's duplicate check: another note of the same type whose first field reads the same once
markup and spacing are ignored. Only a warning — duplicates are allowed. */
export function findDuplicateNotes(notes: FlashcardNote[], notetype: FlashcardNotetype, values: Record<string, string>, ownId: string | null): FlashcardNote[] {
    const firstField = notetype.fields[0];

    if (!firstField) {
        return [];
    }

    const target = normalizeForDuplicateCheck(values[firstField.id] ?? "");

    if (target === "") {
        return [];
    }

    return notes.filter(
        (note) => note.notetypeId === notetype.id && note.id !== ownId && normalizeForDuplicateCheck(note.fields[firstField.id] ?? "") === target
    );
}

/* The number Anki's cloze button uses: one more than the highest already in the note. */
export function getNextClozeNumber(values: Record<string, string>): number {
    let highest = 0;

    for (const value of Object.values(values)) {
        for (const number of getClozeNumbers(value)) {
            highest = Math.max(highest, number);
        }
    }

    return highest + 1;
}

/* For a cloze notetype, whether the note has any deletion at all — without one it has no cards. */
export function hasClozeDeletion(values: Record<string, string>): boolean {
    return getNextClozeNumber(values) > 1;
}

export function moveCardsToDeck(cards: FlashcardCard[], deckId: string, now: Date): FlashcardCard[] {
    return cards.filter((card) => card.deckId !== deckId).map((card) => ({ ...card, deckId, modifiedAt: now }));
}

export function setCardsSuspended(cards: FlashcardCard[], isSuspended: boolean, now: Date): FlashcardCard[] {
    return cards.filter((card) => card.isSuspended !== isSuspended).map((card) => ({ ...card, isSuspended, modifiedAt: now }));
}

/* What the browser shows for a note in its first column. */
export function getNoteSortText(note: FlashcardNote, notetype: FlashcardNotetype | undefined): string {
    /* Engine notes have no stored sentence; the pattern (and what it holds fixed) names them. */
    if (notetype?.kind === "engine") {
        const instructions = note.engineInstructions;
        const pinned = Object.values(instructions?.pinnedVariants ?? {}).join(" · ");

        return instructions ? `${instructions.patternId}${pinned ? ` (${pinned})` : ""}` : "(no pattern)";
    }

    const fieldId = notetype?.sortFieldId || notetype?.fields[0]?.id;
    const value = fieldId ? note.fields[fieldId] ?? "" : Object.values(note.fields)[0] ?? "";

    return stripHtml(value).replace(/\[sound:[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
}
