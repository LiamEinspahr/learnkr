import type { FlashcardDeck } from "../../structure/FlashcardDeck";

/* Decks nest by name, as in Anki: "Korean::Grammar" is a child of "Korean". There is no parent
id to keep consistent — renaming a deck moves it — so hierarchy is always read from names. */
export const DECK_SEPARATOR = "::";

export function getDeckPath(deck: FlashcardDeck): string[] {
    return deck.name.split(DECK_SEPARATOR).map((part) => part.trim()).filter((part) => part !== "");
}

function isPathPrefix(prefix: string[], path: string[]): boolean {
    return prefix.length <= path.length && prefix.every((part, index) => part.toLowerCase() === path[index].toLowerCase());
}

/* The deck and everything beneath it. */
export function getDeckWithDescendants(decks: FlashcardDeck[], root: FlashcardDeck): FlashcardDeck[] {
    const rootPath = getDeckPath(root);

    return decks.filter((deck) => isPathPrefix(rootPath, getDeckPath(deck)));
}

/* The deck and every deck above it, nearest first. */
export function getDeckWithAncestors(decks: FlashcardDeck[], deck: FlashcardDeck): FlashcardDeck[] {
    const path = getDeckPath(deck);

    return decks
        .filter((candidate) => isPathPrefix(getDeckPath(candidate), path))
        .sort((a, b) => getDeckPath(b).length - getDeckPath(a).length);
}

export type DeckTreeNode = {
    children: DeckTreeNode[];
    deck: FlashcardDeck;
    depth: number;
    /* The last name component, e.g. "Grammar" for "Korean::Grammar". */
    label: string;
};

/* A deck whose parent does not exist as a deck of its own (possible after an import) is shown at
the top level rather than hidden. */
export function buildDeckTree(decks: FlashcardDeck[]): DeckTreeNode[] {
    const sorted = [...decks].sort((a, b) => a.name.localeCompare(b.name));
    const nodesByPath = new Map<string, DeckTreeNode>();
    const roots: DeckTreeNode[] = [];

    for (const deck of sorted) {
        const path = getDeckPath(deck);
        const node: DeckTreeNode = { children: [], deck, depth: 0, label: path[path.length - 1] ?? deck.name };
        let parent: DeckTreeNode | undefined;

        for (let length = path.length - 1; length > 0 && !parent; length -= 1) {
            parent = nodesByPath.get(path.slice(0, length).join(DECK_SEPARATOR).toLowerCase());
        }

        nodesByPath.set(path.join(DECK_SEPARATOR).toLowerCase(), node);

        if (parent) {
            node.depth = parent.depth + 1;
            parent.children.push(node);
        } else {
            roots.push(node);
        }
    }

    return roots;
}
