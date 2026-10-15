import type { FlashcardCard } from "../../../flashcards/structure/FlashcardCard";
import type { FlashcardDeck } from "../../../flashcards/structure/FlashcardDeck";
import type { ReviewPageAction, ReviewPageState } from "./ReviewPageState";

export const initialReviewPageState: ReviewPageState = {
    cards: [],
    deckConfigs: [],
    decks: [],
    error: null,
    loading: true,
    notesById: new Map(),
    notetypesById: new Map(),
    undoStack: [],
};

function replaceCard(cards: FlashcardCard[], card: FlashcardCard): FlashcardCard[] {
    return cards.map((existing) => (existing.id === card.id ? card : existing));
}

function replaceDecks(decks: FlashcardDeck[], updated: FlashcardDeck[]): FlashcardDeck[] {
    const updatedById = new Map(updated.map((deck) => [deck.id, deck]));

    return decks.map((deck) => updatedById.get(deck.id) ?? deck);
}

export function reviewPageReducer(state: ReviewPageState, action: ReviewPageAction): ReviewPageState {
    switch (action.type) {
        case "SET_COLLECTION":
            return {
                ...state,
                cards: action.payload.cards,
                deckConfigs: action.payload.deckConfigs,
                decks: action.payload.decks,
                error: null,
                loading: false,
                notesById: new Map(action.payload.notes.map((note) => [note.id, note])),
                notetypesById: new Map(action.payload.notetypes.map((notetype) => [notetype.id, notetype])),
            };

        case "SET_LOADING":
            return { ...state, loading: action.payload };

        case "SET_ERROR":
            return { ...state, error: action.payload, loading: false };

        case "APPLY_ANSWER":
            return {
                ...state,
                cards: replaceCard(state.cards, action.payload.card),
                decks: replaceDecks(state.decks, action.payload.decks),
                undoStack: [...state.undoStack, action.payload.undo],
            };

        case "APPLY_UNDO": {
            const entry = state.undoStack[state.undoStack.length - 1];

            if (!entry) {
                return state;
            }

            return {
                ...state,
                cards: replaceCard(state.cards, entry.previousCard),
                decks: replaceDecks(state.decks, entry.previousDecks),
                undoStack: state.undoStack.slice(0, -1),
            };
        }

        default:
            return state;
    }
}
