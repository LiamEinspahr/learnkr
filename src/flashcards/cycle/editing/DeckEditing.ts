import {
    DEFAULT_DECK_CONFIG_ID,
    DEFAULT_DECK_ID,
    VOCABULARY_DECK_CONFIG_ID,
    VOCABULARY_DECK_ID,
} from "../../defaults/BuiltInFlashcardDefaults";
import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../../structure/FlashcardDeck";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import { DECK_SEPARATOR, getDeckPath, getDeckWithDescendants } from "../queue/DeckTree";
import { createEditingId } from "./NotetypeEditing";

/* Deck management, as in Anki's deck list: create, rename (which is also how a deck moves — the
hierarchy lives in the "::" name), delete, and the presets ("deck options") decks share. Pure:
callers save what these return with saveFlashcardChanges. */

/* The Default deck is where cards go when nothing else is chosen, and the vocabulary page reads
its deck by id, so both can be renamed and configured but not deleted. The same goes for the two
presets they start with, which the app also recreates if they go missing. */
export function isProtectedDeck(deckId: string): boolean {
    return deckId === DEFAULT_DECK_ID || deckId === VOCABULARY_DECK_ID;
}

export function isProtectedDeckConfig(configId: string): boolean {
    return configId === DEFAULT_DECK_CONFIG_ID || configId === VOCABULARY_DECK_CONFIG_ID;
}

/* "  Korean ::  Grammar:: " → "Korean::Grammar". */
export function normalizeDeckName(name: string): string {
    return name.split(DECK_SEPARATOR).map((part) => part.trim()).filter((part) => part !== "").join(DECK_SEPARATOR);
}

function sameName(a: string, b: string): boolean {
    return normalizeDeckName(a).toLowerCase() === normalizeDeckName(b).toLowerCase();
}

function isInside(path: string[], ancestor: string[]): boolean {
    return path.length > ancestor.length && ancestor.every((part, index) => part.toLowerCase() === path[index].toLowerCase());
}

function createDeckDocument(name: string, deckConfigId: string, takenIds: Iterable<string>, now: Date): FlashcardDeck {
    return { createdAt: now, deckConfigId, description: "", id: createEditingId("deck-", takenIds), modifiedAt: now, name };
}

/* Decks for any parent in the path that does not exist yet, so "Korean::Grammar" never sits at
the top level waiting for a "Korean" that was never made. Anki does the same. */
function createMissingParents(name: string, decks: FlashcardDeck[], deckConfigId: string, now: Date): FlashcardDeck[] {
    const parts = name.split(DECK_SEPARATOR);
    const created: FlashcardDeck[] = [];
    const taken = decks.map((deck) => deck.id);

    for (let length = 1; length < parts.length; length += 1) {
        const parentName = parts.slice(0, length).join(DECK_SEPARATOR);

        if (![...decks, ...created].some((deck) => sameName(deck.name, parentName))) {
            const parent = createDeckDocument(parentName, deckConfigId, [...taken, ...created.map((deck) => deck.id)], now);

            created.push(parent);
        }
    }

    return created;
}

export type DeckPlan = { decks: FlashcardDeck[]; error: null; focusDeckId: string } | { error: string };

/* A new deck, plus any parents it needs. A new subdeck uses its parent's preset; a new top-level
deck the default one. */
export function planCreateDeck(name: string, decks: FlashcardDeck[], now: Date): DeckPlan {
    const normalized = normalizeDeckName(name);

    if (normalized === "") {
        return { error: "Give the deck a name." };
    }

    if (decks.some((deck) => sameName(deck.name, normalized))) {
        return { error: `There is already a deck called "${normalized}".` };
    }

    const parts = normalized.split(DECK_SEPARATOR);
    const parent = parts.length > 1 ? decks.find((deck) => sameName(deck.name, parts.slice(0, -1).join(DECK_SEPARATOR))) : undefined;
    const deckConfigId = parent?.deckConfigId ?? DEFAULT_DECK_CONFIG_ID;
    const parents = createMissingParents(normalized, decks, deckConfigId, now);
    const deck = createDeckDocument(normalized, deckConfigId, [...decks, ...parents].map((candidate) => candidate.id), now);

    return { decks: [...parents, deck], error: null, focusDeckId: deck.id };
}

/* Renaming a deck renames its subdecks with it ("Korean" → "Language::Korean" moves
"Korean::Grammar" to "Language::Korean::Grammar"). A deck cannot be moved inside itself, and the
new names must not collide with decks outside the moved branch. */
export function planRenameDeck(deckId: string, newName: string, decks: FlashcardDeck[], now: Date): DeckPlan {
    const deck = decks.find((candidate) => candidate.id === deckId);
    const normalized = normalizeDeckName(newName);

    if (!deck) {
        return { error: "That deck no longer exists." };
    }

    if (normalized === "") {
        return { error: "Give the deck a name." };
    }

    const oldPath = getDeckPath(deck);
    const newPath = normalized.split(DECK_SEPARATOR);

    if (isInside(newPath, oldPath)) {
        return { error: "A deck cannot be moved inside itself." };
    }

    const branch = getDeckWithDescendants(decks, deck);
    const branchIds = new Set(branch.map((candidate) => candidate.id));
    const others = decks.filter((candidate) => !branchIds.has(candidate.id));
    const renamed = branch.map((candidate) => {
        const name = [...newPath, ...getDeckPath(candidate).slice(oldPath.length)].join(DECK_SEPARATOR);

        return { ...candidate, modifiedAt: now, name };
    });
    const clash = renamed.find((candidate) => others.some((other) => sameName(other.name, candidate.name)));

    if (clash) {
        return { error: `There is already a deck called "${clash.name}".` };
    }

    const changed = renamed.filter((candidate) => candidate.name !== decks.find((original) => original.id === candidate.id)?.name);
    const parents = createMissingParents(normalized, [...others, ...renamed], deck.deckConfigId, now);

    return { decks: [...parents, ...changed], error: null, focusDeckId: deck.id };
}

export type DeckDeletePlan = {
    deletedCardIds: string[];
    deletedDeckIds: string[];
    /* Notes whose every card was in the deleted decks. A note with cards elsewhere stays. */
    deletedNoteIds: string[];
    /* Protected subdecks (Default, Vocabulary) are kept, moved to the top level. */
    movedDecks: FlashcardDeck[];
};

/* Deleting a deck deletes its subdecks and every card in them, as in Anki. Review history is kept. */
export function planDeleteDeck(input: { cards: FlashcardCard[]; deckId: string; decks: FlashcardDeck[]; notes: FlashcardNote[]; now: Date }): DeckDeletePlan | null {
    const deck = input.decks.find((candidate) => candidate.id === input.deckId);

    if (!deck || isProtectedDeck(deck.id)) {
        return null;
    }

    const branch = getDeckWithDescendants(input.decks, deck);
    const kept = branch.filter((candidate) => isProtectedDeck(candidate.id));
    const deletedDeckIds = new Set(branch.filter((candidate) => !isProtectedDeck(candidate.id)).map((candidate) => candidate.id));
    const deletedCards = input.cards.filter((card) => deletedDeckIds.has(card.deckId));
    const deletedCardIds = new Set(deletedCards.map((card) => card.id));
    const affectedNoteIds = new Set(deletedCards.map((card) => card.noteId));
    const survivingNoteIds = new Set(input.cards.filter((card) => !deletedCardIds.has(card.id) && affectedNoteIds.has(card.noteId)).map((card) => card.noteId));
    const deletedNoteIds = input.notes.filter((note) => affectedNoteIds.has(note.id) && !survivingNoteIds.has(note.id)).map((note) => note.id);
    const movedDecks = kept.map((candidate) => ({ ...candidate, modifiedAt: input.now, name: getDeckPath(candidate).slice(-1)[0] ?? candidate.name }));

    return { deletedCardIds: [...deletedCardIds], deletedDeckIds: [...deletedDeckIds], deletedNoteIds, movedDecks };
}

/* ---------------- presets ---------------- */

/* Anki's step notation: "1m 10m", "1h", "1d", "30s"; a bare number means minutes. */
export function parseSteps(text: string): number[] | null {
    const parts = text.trim().split(/[\s,]+/).filter(Boolean);
    const minutes: number[] = [];

    for (const part of parts) {
        const match = part.match(/^(\d+(?:\.\d+)?)([smhd]?)$/i);

        if (!match) {
            return null;
        }

        const value = Number(match[1]);
        const unit = match[2].toLowerCase();
        const inMinutes = unit === "s" ? value / 60 : unit === "h" ? value * 60 : unit === "d" ? value * 1440 : value;

        if (inMinutes <= 0) {
            return null;
        }

        minutes.push(inMinutes);
    }

    return minutes;
}

export function formatSteps(minutes: number[]): string {
    return minutes
        .map((value) => {
            if (value >= 1440 && value % 1440 === 0) {
                return `${value / 1440}d`;
            }

            if (value >= 60 && value % 60 === 0) {
                return `${value / 60}h`;
            }

            if (value < 1) {
                return `${Math.round(value * 60)}s`;
            }

            return `${value}m`;
        })
        .join(" ");
}

export function validateDeckConfig(config: FlashcardDeckConfig, others: FlashcardDeckConfig[]): string[] {
    const problems: string[] = [];
    const isWhole = (value: number) => Number.isInteger(value) && value >= 0;

    if (config.name.trim() === "") {
        problems.push("Give the preset a name.");
    } else if (others.some((other) => other.id !== config.id && other.name.trim().toLowerCase() === config.name.trim().toLowerCase())) {
        problems.push(`There is already a preset called "${config.name.trim()}".`);
    }

    if (!isWhole(config.newCardsPerDay) || config.newCardsPerDay > 9999) {
        problems.push("New cards per day must be a whole number from 0 to 9999.");
    }

    if (!isWhole(config.reviewsPerDay) || config.reviewsPerDay > 99999) {
        problems.push("Maximum reviews per day must be a whole number from 0 to 99999.");
    }

    if (!(config.desiredRetention >= 0.7 && config.desiredRetention <= 0.99)) {
        problems.push("Desired retention must be between 0.70 and 0.99.");
    }

    if (!isWhole(config.maximumIntervalDays) || config.maximumIntervalDays < 1 || config.maximumIntervalDays > 36500) {
        problems.push("Maximum interval must be from 1 to 36500 days.");
    }

    return problems;
}

/* A copy of a preset under a new name, for "Add preset" / "Clone preset". */
export function clonePreset(source: FlashcardDeckConfig, name: string, configs: FlashcardDeckConfig[]): FlashcardDeckConfig {
    return {
        ...source,
        fsrsParameters: [...source.fsrsParameters],
        id: createEditingId("preset-", configs.map((config) => config.id)),
        learningStepsMinutes: [...source.learningStepsMinutes],
        name,
        relearningStepsMinutes: [...source.relearningStepsMinutes],
    };
}

/* Decks using a deleted preset fall back to the default one, as in Anki. */
export function planDeletePreset(configId: string, decks: FlashcardDeck[], now: Date): FlashcardDeck[] | null {
    if (isProtectedDeckConfig(configId)) {
        return null;
    }

    return decks
        .filter((deck) => deck.deckConfigId === configId)
        .map((deck) => ({ ...deck, deckConfigId: DEFAULT_DECK_CONFIG_ID, modifiedAt: now }));
}
