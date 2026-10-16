import { useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch } from "react";
import { auth } from "../../../../lib/firebase";
import { saveReviewAnswer, undoReviewAnswer } from "../../../../services/flashcardService";
import type { CardFrameStores } from "../../../../components/card-frame/cardFrameDocument";
import type { FlashcardRating } from "../../../../flashcards/structure/FlashcardReviewLogEntry";
import { answerCard } from "../../../../flashcards/cycle/scheduling/AnswerCard";
import { createSchedulingContext, describeNextCardState, getNextCardStates } from "../../../../flashcards/cycle/scheduling/NextCardStates";
import { DEFAULT_ROLLOVER_HOUR, getStudyDayStart } from "../../../../flashcards/cycle/scheduling/StudyDay";
import { recordAnswerInDecks } from "../../../../flashcards/cycle/queue/DailyLimits";
import { buildStudyQueue, getNextStudyCard } from "../../../../flashcards/cycle/queue/StudyQueue";
import { createDefaultDeckConfig } from "../../../../flashcards/defaults/BuiltInFlashcardDefaults";
import type { ReviewPageAction, ReviewPageState } from "../../reducer/ReviewPageState";
import ReviewCard from "../review-card/ReviewCard";
import type { ReviewAnswerDetails } from "../review-card/ReviewCard";
import { extractMediaReferences } from "../../../../flashcards/anki/AnkiMediaReferences";
import { getMediaUrls } from "../../../../services/mediaService";
import NoteEditorDialog from "../../../../components/flashcard-editing/NoteEditorDialog";
import type { FlashcardCollection } from "../../../../services/flashcardService";
import type { FlashcardCard } from "../../../../flashcards/structure/FlashcardCard";
import type { EngineRuntime } from "../../../../flashcards/cycle/engine/EngineCardGeneration";
import styles from "./ReviewSession.module.css";

type ReviewSessionProps = {
    deckId: string;
    dispatch: Dispatch<ReviewPageAction>;
    /* The sentence engine, once loaded; engine cards are only served when it is. */
    engineRuntime: EngineRuntime | null;
    isCardAvailable: (card: FlashcardCard) => boolean;
    /* After the current note was edited, so the page reloads the session copy. */
    onCollectionChanged: () => void;
    onExit: () => void;
    state: ReviewPageState;
};

const LOCAL_STORE_KEY = "learnkr.cardFrame.localStorage";

function loadLocalStore(): Record<string, string> {
    try {
        return JSON.parse(window.localStorage.getItem(LOCAL_STORE_KEY) ?? "{}") as Record<string, string>;
    } catch {
        return {};
    }
}

/* One showing of a card: answering moves its repetition count on, so the same card shown next
time is a different showing. */
function getShowingKey(card: FlashcardCard): string {
    return `${card.id}:${card.reps}`;
}

/* How often the session re-reads the clock while idle, so a learning card coming due appears
without the user having to do anything. */
const CLOCK_TICK_MILLISECONDS = 15_000;

export default function ReviewSession({ deckId, dispatch, engineRuntime, isCardAvailable, onCollectionChanged, onExit, state }: ReviewSessionProps) {
    const [now, setNow] = useState(() => new Date());
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    /* sessionStorage for card templates lasts for this visit, as it would in Anki's reviewer;
    localStorage persists across visits. */
    const [stores, setStores] = useState<CardFrameStores>(() => ({ local: loadLocalStore(), session: {} }));
    const [isEditing, setIsEditing] = useState(false);
    /* The real guards; isSaving above only drives the display. Keys pressed inside the card arrive
    as messages, which React does not render between, so a second key can run before isSaving is
    true — and a key queued just before the next card renders still holds the previous card. A ref
    is current the moment it is set, and the answered showings (card id and repetition) make an
    answer to a card that has already moved on a no-op. */
    const isSavingRef = useRef(false);
    const answeredShowingsRef = useRef(new Set<string>());
    const editorCollection = useMemo<FlashcardCollection>(
        () => ({
            cards: state.cards,
            deckConfigs: state.deckConfigs,
            decks: state.decks,
            notes: [...state.notesById.values()],
            notetypes: [...state.notetypesById.values()],
        }),
        [state.cards, state.deckConfigs, state.decks, state.notesById, state.notetypesById]
    );

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), CLOCK_TICK_MILLISECONDS);

        return () => window.clearInterval(timer);
    }, []);

    const deck = state.decks.find((candidate) => candidate.id === deckId) ?? null;
    const queue = useMemo(
        () => buildStudyQueue({ cards: state.cards, deckConfigs: state.deckConfigs, decks: state.decks, isCardAvailable, now, rootDeckId: deckId }),
        [state.cards, state.deckConfigs, state.decks, isCardAvailable, now, deckId]
    );
    const next = getNextStudyCard(queue, now);
    /* The note's modification time is part of the key, so editing the current card's note (which can
    add pictures) fetches its media again and redraws it. */
    const currentNoteModifiedMs = next.card ? state.notesById.get(next.card.noteId)?.modifiedAt.getTime() ?? 0 : 0;
    const currentCardKey = next.card ? `${next.card.id}:${next.card.reps}:${currentNoteModifiedMs}` : null;

    /* Media for the card about to be shown, as Storage download URLs keyed by filename. The card is
    held back until they are known, so it renders once with its pictures and audio rather than
    reloading its frame when they arrive. URLs are cached by the media service, so a card seen
    before costs nothing. */
    const [media, setMedia] = useState<{ key: string; urls: Map<string, string> } | null>(null);

    useEffect(() => {
        const user = auth.currentUser;
        const card = next.card;

        if (!user || !card || currentCardKey === null) {
            return;
        }

        const note = state.notesById.get(card.noteId);
        const notetype = state.notetypesById.get(card.notetypeId);
        const sources = [
            ...Object.values(note?.fields ?? {}),
            ...(notetype?.templates ?? []).flatMap((template) => [template.questionFormat, template.answerFormat]),
        ];
        const names = [...new Set(sources.flatMap((text) => extractMediaReferences(text)))];
        let isActive = true;

        getMediaUrls(user.uid, names)
            .catch(() => new Map<string, string>())
            .then((urls) => {
                if (isActive) {
                    setMedia({ key: currentCardKey, urls });
                }
            });

        return () => {
            isActive = false;
        };
        // The key captures the card identity and repetition; the note and notetype follow from it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentCardKey]);

    function getDeckConfigFor(cardDeckId: string) {
        const cardDeck = state.decks.find((candidate) => candidate.id === cardDeckId);

        return state.deckConfigs.find((config) => config.id === cardDeck?.deckConfigId) ?? createDefaultDeckConfig();
    }

    function handleStoresChange(nextStores: CardFrameStores) {
        setStores(nextStores);

        try {
            window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(nextStores.local));
        } catch {
            /* Storage full or blocked: card templates keep working for this visit. */
        }
    }

    async function handleAnswer(rating: FlashcardRating, details: ReviewAnswerDetails) {
        const user = auth.currentUser;
        const card = next.card;
        const cardDeck = card ? state.decks.find((candidate) => candidate.id === card.deckId) : null;

        if (!user || !card || !cardDeck || isSavingRef.current || answeredShowingsRef.current.has(getShowingKey(card))) {
            return;
        }

        isSavingRef.current = true;

        const answeredAt = new Date();
        const context = createSchedulingContext(getDeckConfigFor(card.deckId), answeredAt, DEFAULT_ROLLOVER_HOUR);
        const result = answerCard(card, rating, context, details);
        const updatedDecks = recordAnswerInDecks(state.decks, cardDeck, card.state, getStudyDayStart(answeredAt, DEFAULT_ROLLOVER_HOUR));
        const previousDecks = state.decks.filter((candidate) => updatedDecks.some((updated) => updated.id === candidate.id));

        setIsSaving(true);
        setSaveError(null);

        try {
            await saveReviewAnswer(user.uid, result.card, result.reviewLogEntry, updatedDecks);
            answeredShowingsRef.current.add(getShowingKey(card));
            dispatch({
                type: "APPLY_ANSWER",
                payload: {
                    card: result.card,
                    decks: updatedDecks,
                    undo: { previousCard: card, previousDecks, reviewLogEntryId: result.reviewLogEntry.id },
                },
            });
            setNow(new Date());
        } catch (error) {
            console.error("Failed to save answer:", error);
            setSaveError("That answer could not be saved. Check your connection and try again.");
        } finally {
            isSavingRef.current = false;
            setIsSaving(false);
        }
    }

    async function handleUndo() {
        const user = auth.currentUser;
        const entry = state.undoStack[state.undoStack.length - 1];

        if (!user || !entry || isSavingRef.current) {
            return;
        }

        isSavingRef.current = true;
        setIsSaving(true);
        setSaveError(null);

        try {
            await undoReviewAnswer(user.uid, entry.previousCard, entry.reviewLogEntryId, entry.previousDecks);
            /* The card is back to how it was, so that showing may be answered again. */
            answeredShowingsRef.current.delete(getShowingKey(entry.previousCard));
            dispatch({ type: "APPLY_UNDO" });
            setNow(new Date());
        } catch (error) {
            console.error("Failed to undo answer:", error);
            setSaveError("The last answer could not be undone.");
        } finally {
            isSavingRef.current = false;
            setIsSaving(false);
        }
    }

    if (!deck) {
        return <p className={styles.message}>That deck no longer exists.</p>;
    }

    if (next.card === null) {
        return (
            <div className={styles.finished}>
                <h2>Congratulations! You have finished this deck for now.</h2>
                {next.nextLearningDue && (
                    <p>
                        The next learning card will be ready at{" "}
                        {next.nextLearningDue.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.
                    </p>
                )}
                {queue.unavailableCount > 0 && (
                    <p className={styles.attention}>
                        {queue.unavailableCount} engine card{queue.unavailableCount === 1 ? " is" : "s are"} waiting because the sentence engine cannot currently generate {queue.unavailableCount === 1 ? "it" : "them"}.
                    </p>
                )}
                <div className={styles.finishedActions}>
                    {state.undoStack.length > 0 && (
                        <button type="button" className={styles.secondaryButton} onClick={() => { handleUndo().catch(console.error); }}>
                            Undo last answer
                        </button>
                    )}
                    <button type="button" className={styles.primaryButton} onClick={onExit}>
                        Back to decks
                    </button>
                </div>
                {saveError && <p className={styles.error}>{saveError}</p>}
            </div>
        );
    }

    const card = next.card;
    const note = state.notesById.get(card.noteId);
    const notetype = state.notetypesById.get(card.notetypeId);
    const cardDeck = state.decks.find((candidate) => candidate.id === card.deckId);

    if (!note || !notetype) {
        return <p className={styles.error}>This card's note or notetype is missing, so it cannot be shown.</p>;
    }

    const states = getNextCardStates(card, createSchedulingContext(getDeckConfigFor(card.deckId), now, DEFAULT_ROLLOVER_HOUR));
    const intervalLabels = {
        1: describeNextCardState(states[1]),
        2: describeNextCardState(states[2]),
        3: describeNextCardState(states[3]),
        4: describeNextCardState(states[4]),
    };

    return (
        <>
            {saveError && <p className={styles.error}>{saveError}</p>}
            {media?.key !== currentCardKey ? (
                <p className={styles.message}>Loading card…</p>
            ) : (
            <ReviewCard
                key={currentCardKey}
                mediaUrls={media.urls}
                canUndo={state.undoStack.length > 0}
                card={card}
                counts={queue.counts}
                deckName={cardDeck?.name ?? deck.name}
                engineRuntime={engineRuntime}
                intervalLabels={intervalLabels}
                isSaving={isSaving}
                kind={next.kind}
                note={note}
                notetype={notetype}
                onAnswer={(rating, details) => { handleAnswer(rating, details).catch(console.error); }}
                isKeyboardPaused={isEditing}
                onEdit={() => setIsEditing(true)}
                onExit={onExit}
                onStoresChange={handleStoresChange}
                onUndo={() => { handleUndo().catch(console.error); }}
                stores={stores}
            />
            )}
            <NoteEditorDialog
                collection={editorCollection}
                isOpen={isEditing}
                note={note}
                onClose={() => setIsEditing(false)}
                onCollectionChanged={onCollectionChanged}
            />
        </>
    );
}
