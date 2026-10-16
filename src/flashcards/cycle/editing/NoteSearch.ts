import type { FlashcardCard } from "../../structure/FlashcardCard";
import type { FlashcardDeck } from "../../structure/FlashcardDeck";
import type { FlashcardNote } from "../../structure/FlashcardNote";
import type { FlashcardNotetype } from "../../structure/FlashcardNotetype";
import { extractMediaReferences } from "../../anki/AnkiMediaReferences";
import { stripHtml } from "../template/TemplateRenderer";

/* The browser's search box: a working subset of Anki's search syntax.

    물             notes containing the text (any field; * and _ are wildcards)
    "two words"    an exact phrase
    -word          negation; works on every term below
    a or b         either side (terms without "or" between them must all match)
    deck:Korean    in the deck or any subdeck; deck:Korean::* also works
    note:Basic     note type name
    tag:verb       tag, including child tags (tag:verb::*); tag:none for untagged notes
    is:new / is:learn / is:review / is:due / is:suspended / is:buried
    added:7        added in the last 7 days
    media:a.jpg    notes whose fields use that media file
    Korean:물      a field by name; the whole field must match (use * for "contains")

Matching ignores case and markup. */

export type NoteSearchContext = {
    cardsByNoteId: Map<string, FlashcardCard[]>;
    decksById: Map<string, FlashcardDeck>;
    notetypesById: Map<string, FlashcardNotetype>;
    now: Date;
};

type Term = { isNegated: boolean; key: string | null; value: string };

/* Splits on whitespace outside quotes; quotes may wrap a whole term or just its value. */
function tokenize(query: string): string[] {
    const tokens: string[] = [];
    let current = "";
    let isQuoted = false;

    for (const character of query) {
        if (character === "\"") {
            isQuoted = !isQuoted;
            current += character;
        } else if (/\s/.test(character) && !isQuoted) {
            if (current !== "") {
                tokens.push(current);
            }

            current = "";
        } else {
            current += character;
        }
    }

    if (current !== "") {
        tokens.push(current);
    }

    return tokens;
}

function parseTerm(token: string): Term {
    let text = token;
    let isNegated = false;

    if (text.startsWith("-") && text.length > 1) {
        isNegated = true;
        text = text.slice(1);
    }

    /* A colon inside quotes is part of the value, never a key separator. */
    const colon = text.indexOf(":");
    const firstQuote = text.indexOf("\"");

    if (colon > 0 && (firstQuote === -1 || colon < firstQuote)) {
        return { isNegated, key: text.slice(0, colon).replace(/"/g, "").toLowerCase(), value: text.slice(colon + 1).replace(/"/g, "") };
    }

    return { isNegated, key: null, value: text.replace(/"/g, "") };
}

function normalize(text: string): string {
    return text.normalize("NFC").toLowerCase();
}

/* Anki wildcards: * any run of characters, _ exactly one. Everything else is literal. */
function globToRegExp(glob: string, isWhole: boolean): RegExp {
    const body = [...normalize(glob)]
        .map((character) => (character === "*" ? "[\\s\\S]*" : character === "_" ? "[\\s\\S]" : character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
        .join("");

    return new RegExp(isWhole ? `^${body}$` : body);
}

export function parseNoteSearch(query: string): Term[][] {
    const groups: Term[][] = [[]];

    for (const token of tokenize(query.trim())) {
        if (token.toLowerCase() === "or") {
            groups.push([]);
        } else {
            groups[groups.length - 1].push(parseTerm(token));
        }
    }

    return groups.filter((group) => group.length > 0);
}

function getPlainFields(note: FlashcardNote, cache: Map<string, string[]>): string[] {
    let plain = cache.get(note.id);

    if (!plain) {
        /* An engine note's text is generated, so its pattern id is what a search can find. */
        plain = [...Object.values(note.fields), note.engineInstructions?.patternId ?? ""].map((value) => normalize(stripHtml(value)));
        cache.set(note.id, plain);
    }

    return plain;
}

function isCardDue(card: FlashcardCard, now: Date): boolean {
    return !card.isSuspended && card.state !== "new" && card.due !== null && card.due.getTime() <= now.getTime();
}

function matchesTerm(note: FlashcardNote, term: Term, context: NoteSearchContext, cache: Map<string, string[]>): boolean {
    const cards = context.cardsByNoteId.get(note.id) ?? [];
    const notetype = context.notetypesById.get(note.notetypeId);

    switch (term.key) {
        case null: {
            const pattern = globToRegExp(term.value, false);

            return getPlainFields(note, cache).some((value) => pattern.test(value));
        }

        case "deck": {
            const pattern = globToRegExp(term.value, true);
            const childPattern = globToRegExp(`${term.value}::*`, true);

            return cards.some((card) => {
                const name = normalize(context.decksById.get(card.deckId)?.name ?? "");

                return pattern.test(name) || childPattern.test(name);
            });
        }

        case "note":
            return globToRegExp(term.value, true).test(normalize(notetype?.name ?? ""));

        case "tag": {
            if (term.value.toLowerCase() === "none") {
                return note.tags.length === 0;
            }

            const pattern = globToRegExp(term.value, true);
            const childPattern = globToRegExp(`${term.value}::*`, true);

            return note.tags.some((tag) => pattern.test(normalize(tag)) || childPattern.test(normalize(tag)));
        }

        case "is": {
            const value = term.value.toLowerCase();

            return cards.some((card) => {
                switch (value) {
                    case "new": return card.state === "new";
                    case "learn": return card.state === "learning" || card.state === "relearning";
                    case "review": return card.state === "review" || card.state === "relearning";
                    case "due": return isCardDue(card, context.now);
                    case "suspended": return card.isSuspended;
                    case "buried": return card.buriedUntil !== null && card.buriedUntil.getTime() > context.now.getTime();
                    default: return false;
                }
            });
        }

        case "media": {
            const pattern = globToRegExp(term.value, true);

            return Object.values(note.fields).some((value) => extractMediaReferences(value).some((name) => pattern.test(normalize(name))));
        }

        case "added": {
            const days = Number(term.value);

            return Number.isFinite(days) && context.now.getTime() - note.createdAt.getTime() <= days * 86_400_000;
        }

        default: {
            const field = notetype?.fields.find((candidate) => normalize(candidate.name) === term.key);

            if (!field) {
                return false;
            }

            return globToRegExp(term.value, true).test(normalize(stripHtml(note.fields[field.id] ?? "")));
        }
    }
}

export function searchNotes(notes: FlashcardNote[], query: string, context: NoteSearchContext): FlashcardNote[] {
    const groups = parseNoteSearch(query);

    if (groups.length === 0) {
        return notes;
    }

    const cache = new Map<string, string[]>();

    return notes.filter((note) =>
        groups.some((group) => group.every((term) => matchesTerm(note, term, context, cache) !== term.isNegated))
    );
}

export function buildNoteSearchContext(input: {
    cards: FlashcardCard[];
    decks: FlashcardDeck[];
    notetypes: FlashcardNotetype[];
    now: Date;
}): NoteSearchContext {
    const cardsByNoteId = new Map<string, FlashcardCard[]>();

    for (const card of input.cards) {
        const list = cardsByNoteId.get(card.noteId);

        if (list) {
            list.push(card);
        } else {
            cardsByNoteId.set(card.noteId, [card]);
        }
    }

    return {
        cardsByNoteId,
        decksById: new Map(input.decks.map((deck) => [deck.id, deck])),
        notetypesById: new Map(input.notetypes.map((notetype) => [notetype.id, notetype])),
        now: input.now,
    };
}

/* The search Check Media uses for "show the notes using this file". */
export function buildMediaSearch(name: string): string {
    return `media:"${name.replace(/"/g, "")}"`;
}
