import type { FlashcardCard } from "../../../flashcards/structure/FlashcardCard";
import type { FlashcardDeck, FlashcardDeckConfig } from "../../../flashcards/structure/FlashcardDeck";
import type { FlashcardNote } from "../../../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../../../flashcards/structure/FlashcardNotetype";

/* One answer that can be taken back: everything needed to put the card, its history and the
decks' daily counters exactly as they were. */
export type ReviewUndoEntry = {
    previousCard: FlashcardCard;
    previousDecks: FlashcardDeck[];
    reviewLogEntryId: string;
};

export type ReviewPageState = {
    cards: FlashcardCard[];
    deckConfigs: FlashcardDeckConfig[];
    decks: FlashcardDeck[];
    error: string | null;
    loading: boolean;
    notesById: Map<string, FlashcardNote>;
    notetypesById: Map<string, FlashcardNotetype>;
    /* Answers in this visit, newest last. Cleared when the page unmounts. */
    undoStack: ReviewUndoEntry[];
};

export type ReviewPageAction =
    | {
        type: "SET_COLLECTION";
        payload: {
            cards: FlashcardCard[];
            deckConfigs: FlashcardDeckConfig[];
            decks: FlashcardDeck[];
            notes: FlashcardNote[];
            notetypes: FlashcardNotetype[];
        };
    }
    | { type: "SET_LOADING"; payload: boolean }
    | { type: "SET_ERROR"; payload: string | null }
    | { type: "APPLY_ANSWER"; payload: { card: FlashcardCard; decks: FlashcardDeck[]; undo: ReviewUndoEntry } }
    | { type: "APPLY_UNDO" };
