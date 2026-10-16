import { DEFAULT_DECK_ID } from "../../defaults/BuiltInFlashcardDefaults";
import { buildCardId } from "../../structure/FlashcardCard";
import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype } from "../../structure/FlashcardNotetype";
import { validateQuizValues } from "../quiz/QuizFields";
import { buildMissingCards } from "../template/CardGeneration";
import { hasClozeDeletion } from "./NoteEditing";

/* Anki's Change Note Type: move notes to another notetype, choosing which old field fills each
new field and which old card each new card type continues. A continued card keeps its whole
schedule. It is re-keyed to the id its new card type implies (cards are always noteId-templateId,
which import and the vocabulary page rely on), and the caller rewrites its review history to the
new id, so nothing about the card's past is lost. Old cards nobody continues are deleted.

Card "keys" are template ids for a standard notetype and "c1", "c2"… for a cloze one — the same
values card.templateId holds. */

export type FieldMap = Record<string, string | null>;
/* Target card key → source card key it continues, or null for none. */
export type CardMap = Record<string, string | null>;

/* The source notetype's card keys: its templates, or for cloze the deletions the selected notes
actually have cards for. */
export function getSourceCardKeys(notetype: FlashcardNotetype, cards: FlashcardCard[]): string[] {
    if (notetype.kind !== "cloze") {
        return notetype.templates.map((template) => template.id);
    }

    const numbers = [...new Set(cards.map((card) => Number(card.templateId.replace(/^c/, ""))).filter((number) => number > 0))].sort((a, b) => a - b);

    return (numbers.length > 0 ? numbers : [1]).map((number) => `c${number}`);
}

/* The target notetype's card keys. A cloze target offers as many deletions as the source has
card keys (at least c1), so every old card has somewhere to go. */
export function getTargetCardKeys(notetype: FlashcardNotetype, sourceKeys: string[]): string[] {
    if (notetype.kind !== "cloze") {
        return notetype.templates.map((template) => template.id);
    }

    const highest = Math.max(1, sourceKeys.length, ...sourceKeys.map((key) => Number(key.replace(/^c/, "")) || 0));

    return Array.from({ length: highest }, (_value, index) => `c${index + 1}`);
}

export function describeCardKey(notetype: FlashcardNotetype, key: string): string {
    return notetype.kind === "cloze" ? `Cloze ${key.slice(1)}` : notetype.templates.find((template) => template.id === key)?.name ?? key;
}

/* Fields with the same name are paired first; the rest by position, as in Anki. */
export function getDefaultFieldMap(from: FlashcardNotetype, to: FlashcardNotetype): FieldMap {
    const map: FieldMap = {};
    const used = new Set<string>();

    for (const field of to.fields) {
        const sameName = from.fields.find((candidate) => candidate.name.toLowerCase() === field.name.toLowerCase());

        map[field.id] = sameName?.id ?? null;

        if (sameName) {
            used.add(sameName.id);
        }
    }

    to.fields.forEach((field, index) => {
        const atPosition = from.fields[index];

        if (map[field.id] === null && atPosition && !used.has(atPosition.id)) {
            map[field.id] = atPosition.id;
            used.add(atPosition.id);
        }
    });

    return map;
}

/* Cards are paired by position: the first card type continues the first old card, and so on. */
export function getDefaultCardMap(sourceKeys: string[], targetKeys: string[]): CardMap {
    return Object.fromEntries(targetKeys.map((key, index) => [key, sourceKeys[index] ?? null]));
}

/* An old card can only continue as one new card. */
export function findReusedSourceKeys(cardMap: CardMap): string[] {
    const seen = new Set<string>();
    const reused = new Set<string>();

    for (const source of Object.values(cardMap)) {
        if (source === null) {
            continue;
        }

        if (seen.has(source)) {
            reused.add(source);
        }

        seen.add(source);
    }

    return [...reused];
}

export type ChangeNotetypePlan = {
    /* Old card id → new card id, for every continued card whose id changes. */
    cardIdChanges: Map<string, string>;
    /* Continued (re-keyed) and newly generated cards. */
    cards: FlashcardCard[];
    deletedCardIds: string[];
    keptCardCount: number;
    newCardCount: number;
    /* Notes whose new fields fail the target's checks (a quiz list in the wrong format, a cloze
    note without deletions). They are still changed; they need editing before they can be saved. */
    notesNeedingFixes: Array<{ noteId: string; problems: string[] }>;
    notes: FlashcardNote[];
    /* Notes that would be left with no cards at all. The change is refused while there are any. */
    notesWithoutCards: string[];
};

export function planChangeNotetype(input: {
    cardMap: CardMap;
    cards: FlashcardCard[];
    fieldMap: FieldMap;
    from: FlashcardNotetype;
    notes: FlashcardNote[];
    now: Date;
    to: FlashcardNotetype;
}): ChangeNotetypePlan {
    const { cardMap, fieldMap, from, now, to } = input;
    const targetBySource = new Map<string, string>();

    for (const [target, source] of Object.entries(cardMap)) {
        if (source !== null && !targetBySource.has(source)) {
            targetBySource.set(source, target);
        }
    }

    const cardsByNote = new Map<string, FlashcardCard[]>();

    for (const card of input.cards) {
        cardsByNote.set(card.noteId, [...(cardsByNote.get(card.noteId) ?? []), card]);
    }

    const plan: ChangeNotetypePlan = {
        cardIdChanges: new Map(),
        cards: [],
        deletedCardIds: [],
        keptCardCount: 0,
        newCardCount: 0,
        notes: [],
        notesNeedingFixes: [],
        notesWithoutCards: [],
    };

    for (const note of input.notes) {
        if (note.notetypeId !== from.id) {
            continue;
        }

        const fields: Record<string, string> = {};

        for (const field of to.fields) {
            const sourceId = fieldMap[field.id];

            fields[field.id] = sourceId ? note.fields[sourceId] ?? "" : "";
        }

        const changed: FlashcardNote = { ...note, fields, modifiedAt: now, notetypeId: to.id };
        const oldCards = cardsByNote.get(note.id) ?? [];
        const kept: FlashcardCard[] = [];

        for (const card of oldCards) {
            const target = targetBySource.get(card.templateId);

            if (!target) {
                continue;
            }

            const id = buildCardId(note.id, target);

            kept.push({ ...card, id, modifiedAt: now, notetypeId: to.id, templateId: target });

            if (id !== card.id) {
                plan.cardIdChanges.set(card.id, id);
            }
        }

        const home = oldCards[0];
        const generated = buildMissingCards({
            deckId: home?.deckId ?? DEFAULT_DECK_ID,
            existingCards: kept,
            nextPosition: home?.position ?? 0,
            note: changed,
            notetype: to,
            now,
        }).cards;
        const writtenIds = new Set([...kept, ...generated].map((card) => card.id));

        plan.notes.push(changed);
        plan.cards.push(...kept, ...generated);
        plan.keptCardCount += kept.length;
        plan.newCardCount += generated.length;
        plan.deletedCardIds.push(...oldCards.filter((card) => !writtenIds.has(card.id)).map((card) => card.id));

        if (writtenIds.size === 0) {
            plan.notesWithoutCards.push(note.id);
        }

        const problems = [
            ...(to.kind === "cloze" && !hasClozeDeletion(fields) ? ["no cloze deletion"] : []),
            ...validateQuizValues(to, fields),
        ];

        if (problems.length > 0) {
            plan.notesNeedingFixes.push({ noteId: note.id, problems });
        }
    }

    return plan;
}
