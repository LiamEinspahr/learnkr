import { useEffect, useMemo, useRef, useState } from "react";
import CardFrame from "../../../../components/card-frame/CardFrame";
import type { CardFrameHandle, CardFrameKey } from "../../../../components/card-frame/CardFrame";
import { buildCardFrameDocument, prepareCardSides } from "../../../../components/card-frame/cardFrameDocument";
import type { CardFrameStores } from "../../../../components/card-frame/cardFrameDocument";
import type { FlashcardCard } from "../../../../flashcards/structure/FlashcardCard";
import type { FlashcardNote } from "../../../../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../../../../flashcards/structure/FlashcardNotetype";
import type { FlashcardEngineReviewSnapshot, FlashcardRating } from "../../../../flashcards/structure/FlashcardReviewLogEntry";
import { RATING_LABELS } from "../../../../flashcards/structure/FlashcardReviewLogEntry";
import type { StudyQueueCounts } from "../../../../flashcards/cycle/queue/StudyQueue";
import {
    compareTypedAnswer,
    escapeHtml,
    getTypeAnswerExpected,
    isTypedAnswerCorrect,
    renderCard,
} from "../../../../flashcards/cycle/template/TemplateRenderer";
import { getQuizOrder, gradeCard } from "../../../../flashcards/cycle/quiz/QuizRendering";
import { buildEngineReviewSnapshot, generateEngineCardContent } from "../../../../flashcards/cycle/engine/EngineCardGeneration";
import type { EngineRuntime } from "../../../../flashcards/cycle/engine/EngineCardGeneration";
import type { QuizResponse } from "../../../../flashcards/cycle/quiz/QuizRendering";
import { resolveMediaForDisplay } from "../../../../flashcards/anki/AnkiMediaReferences";
import styles from "./ReviewCard.module.css";

/* One showing of one card. Mounted fresh for every card (the session keys it by card id and
repetition), so "question or answer?" and the answer timer can never leak from the card before. */

/* Time beyond this is not recorded, as in Anki: walking away mid-card should not teach FSRS that
the card took ten minutes. */
const MAXIMUM_ANSWER_MILLISECONDS = 60_000;

/* Everything about one answer that only this showing knows. Both fields are required, so a new
caller cannot quietly leave the engine sentence out of the review log. */
export type ReviewAnswerDetails = {
    engineSnapshot: FlashcardEngineReviewSnapshot | null;
    timeTakenMs: number;
};

type ReviewCardProps = {
    canUndo: boolean;
    card: FlashcardCard;
    counts: StudyQueueCounts;
    deckName: string;
    engineRuntime: EngineRuntime | null;
    intervalLabels: Record<FlashcardRating, string>;
    isSaving: boolean;
    /* True while a dialog (the note editor) is open over the card, so its keys are not shortcuts. */
    isKeyboardPaused: boolean;
    kind: "new" | "learning" | "review";
    /* Filename → Storage download URL for this card's media. */
    mediaUrls: Map<string, string>;
    note: FlashcardNote;
    notetype: FlashcardNotetype;
    onAnswer: (rating: FlashcardRating, details: ReviewAnswerDetails) => void;
    onEdit: () => void;
    onExit: () => void;
    onStoresChange: (stores: CardFrameStores) => void;
    onUndo: () => void;
    stores: CardFrameStores;
};

export default function ReviewCard(props: ReviewCardProps) {
    const { card, note, notetype, deckName, stores } = props;
    const frameRef = useRef<CardFrameHandle>(null);
    const [isAnswerShown, setIsAnswerShown] = useState(false);
    const [typeComparison, setTypeComparison] = useState<string | null>(null);
    /* Filled in when the answer is shown: what was chosen in each quiz, and whether the type-in
    answer matched (null without a type-in box). */
    const [quizResponses, setQuizResponses] = useState<Record<number, QuizResponse>>({});
    const [isTypedCorrect, setIsTypedCorrect] = useState<boolean | null>(null);
    const [shownAt] = useState(() => Date.now());
    /* An engine card's sentence is generated once per showing, from a seed naming this showing,
    so the answer side shows the sentence the question asked about. */
    const [engineContent] = useState(() =>
        notetype.kind === "engine" && props.engineRuntime
            ? generateEngineCardContent({ card, note, notetype, runtime: props.engineRuntime, seed: `${card.id}:${card.reps}:${shownAt}` })
            : null
    );

    const { mediaUrls } = props;
    const rendered = useMemo(() => {
        if (engineContent?.status === "unavailable") {
            const message = `<div class="anki-template-error">${escapeHtml(engineContent.message)}</div>`;

            return { answer: message, css: notetype.css, question: message, quizzes: [], typeAnswerField: null };
        }

        const sides = renderCard({ card, deckName, fieldsByName: engineContent?.fieldsByName, note, notetype });

        /* Fields keep bare filenames (the Anki form); only the displayed copy points at Storage. */
        return {
            ...sides,
            answer: resolveMediaForDisplay(sides.answer, mediaUrls),
            question: resolveMediaForDisplay(sides.question, mediaUrls),
            quizzes: sides.quizzes.map((quiz) => ({ ...quiz, value: resolveMediaForDisplay(quiz.value, mediaUrls) })),
        };
    }, [card, deckName, note, notetype, mediaUrls, engineContent]);
    /* Choices are shuffled per showing; the seed keeps the answer side in the question's order. */
    const quizOrders = useMemo(
        () => rendered.quizzes.map((quiz) => getQuizOrder(quiz, `${card.id}:${card.reps}:${shownAt}`)),
        [rendered.quizzes, card.id, card.reps, shownAt]
    );
    const hasResponses = rendered.typeAnswerField !== null || rendered.quizzes.length > 0;
    const hasBlanks = rendered.typeAnswerField !== null || rendered.quizzes.some((quiz) => quiz.kind === "blanks");
    /* A wrong quiz answer makes Again the default for Space and Enter; anything else defaults to Good. */
    const isCorrect = isAnswerShown ? gradeCard(rendered.quizzes, quizResponses, isTypedCorrect) : null;
    const suggestedRating: FlashcardRating = isCorrect === false ? 1 : 3;

    /* The frame document is built once per side. Rebuilding it whenever the storage shim reports a
    change would reload the card mid-answer, so the stores it starts from are captured when the side
    is first shown; later changes still reach the session through onStoresChange. */
    const [questionStores] = useState(stores);
    const [answerStores, setAnswerStores] = useState(stores);

    const sides = useMemo(
        () => prepareCardSides(
            rendered.question,
            rendered.answer,
            typeComparison,
            rendered.quizzes.length > 0 ? { orders: quizOrders, responses: quizResponses, specs: rendered.quizzes } : null
        ),
        [rendered, typeComparison, quizOrders, quizResponses]
    );

    const documentHtml = useMemo(
        () => buildCardFrameDocument({
            autoplaySides: [isAnswerShown ? "a" : "q"],
            avItems: sides.avItems,
            css: rendered.css,
            html: isAnswerShown ? sides.answerHtml : sides.questionHtml,
            stores: isAnswerShown ? answerStores : questionStores,
        }),
        [isAnswerShown, sides, rendered.css, answerStores, questionStores]
    );

    /* Asking the frame for its responses takes a round trip, and a second Space pressed meanwhile
    must not start another. A ref, because isAnswerShown only changes once the first finishes. */
    const isRevealingRef = useRef(false);

    async function showAnswer() {
        if (isAnswerShown || isRevealingRef.current) {
            return;
        }

        isRevealingRef.current = true;

        if (hasResponses) {
            const responses = await frameRef.current?.requestResponses();

            if (rendered.typeAnswerField) {
                const expected = getTypeAnswerExpected(notetype, note, card, rendered.typeAnswerField);

                setTypeComparison(compareTypedAnswer(expected, responses?.typed ?? ""));
                setIsTypedCorrect(isTypedAnswerCorrect(expected, responses?.typed ?? ""));
            }

            setQuizResponses(responses?.quiz ?? {});
        }

        setAnswerStores(stores);
        setIsAnswerShown(true);
    }

    function answer(rating: FlashcardRating) {
        if (!isAnswerShown || props.isSaving) {
            return;
        }

        /* No explicit stop for audio: answering unmounts this card, and removing its frame ends
        whatever it was playing. */
        props.onAnswer(rating, {
            engineSnapshot: buildEngineReviewSnapshot(engineContent),
            timeTakenMs: Math.min(MAXIMUM_ANSWER_MILLISECONDS, Date.now() - shownAt),
        });
    }

    function replay() {
        frameRef.current?.replayAudio(isAnswerShown ? ["Q", "a"] : ["q"]);
    }

    /* One handler for keys pressed on the page and keys the card frame forwards, so shortcuts work
    wherever focus is. */
    const handleKeyRef = useRef<(key: CardFrameKey) => void>(() => {});

    useEffect(() => {
        handleKeyRef.current = (key: CardFrameKey) => {
            if (props.isKeyboardPaused) {
                return;
            }

            if (key.ctrl && key.key.toLowerCase() === "z") {
                props.onUndo();
                return;
            }

            if (key.ctrl || key.alt) {
                return;
            }

            if (key.key === " " || key.key === "Enter") {
                if (isAnswerShown) {
                    answer(suggestedRating);
                } else {
                    showAnswer().catch((error) => console.error("Failed to show answer:", error));
                }
            } else if (["1", "2", "3", "4"].includes(key.key)) {
                answer(Number(key.key) as FlashcardRating);
            } else if (key.key === "r" || key.key === "R") {
                replay();
            } else if (key.key === "z" || key.key === "u") {
                props.onUndo();
            } else if (key.key === "e" || key.key === "E") {
                props.onEdit();
            } else if (key.key === "Escape") {
                props.onExit();
            }
        };
    });

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            const target = event.target as HTMLElement | null;

            if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
                return;
            }

            if (event.key === " " || ["1", "2", "3", "4"].includes(event.key)) {
                event.preventDefault();
            }

            handleKeyRef.current({ alt: event.altKey, ctrl: event.ctrlKey || event.metaKey, key: event.key, shift: event.shiftKey });
        }

        document.addEventListener("keydown", handleKeyDown);

        return () => document.removeEventListener("keydown", handleKeyDown);
    }, []);

    /* A type-in or fill-in-the-blanks card puts the cursor in its (first) box, so typing can start
    at once. */
    useEffect(() => {
        if (hasBlanks && !isAnswerShown) {
            const timer = window.setTimeout(() => frameRef.current?.focusTypeAnswer(), 150);

            return () => window.clearTimeout(timer);
        }

        return undefined;
    }, [hasBlanks, isAnswerShown]);

    const activeCount = props.kind === "new" ? "new" : props.kind === "learning" ? "learning" : "review";

    return (
        <div className={styles.reviewer}>
            <div className={styles.topBar}>
                <button type="button" className={styles.linkButton} onClick={props.onExit} title="Back to decks (Esc)">
                    ← Decks
                </button>
                <span className={styles.deckName}>{deckName}</span>
                <span className={styles.counts} aria-label="Remaining new, learning and due cards">
                    <span className={`${styles.newCount} ${activeCount === "new" && !isAnswerShown ? styles.active : ""}`}>{props.counts.new}</span>
                    <span>+</span>
                    <span className={`${styles.learningCount} ${activeCount === "learning" && !isAnswerShown ? styles.active : ""}`}>{props.counts.learning}</span>
                    <span>+</span>
                    <span className={`${styles.reviewCount} ${activeCount === "review" && !isAnswerShown ? styles.active : ""}`}>{props.counts.review}</span>
                </span>
            </div>

            <div className={styles.frameArea}>
                <CardFrame
                    ref={frameRef}
                    documentHtml={documentHtml}
                    stores={stores}
                    onStoresChange={props.onStoresChange}
                    onKey={(key) => handleKeyRef.current(key)}
                    onTypeAnswerEnter={() => {
                        if (isAnswerShown) {
                            answer(suggestedRating);
                        } else {
                            showAnswer().catch((error) => console.error("Failed to show answer:", error));
                        }
                    }}
                />
            </div>

            <div className={styles.bottomBar}>
                <button type="button" className={styles.secondaryButton} onClick={props.onUndo} disabled={!props.canUndo} title="Undo last answer (Z)">
                    Undo
                </button>

                <div className={styles.answerButtons}>
                    {!isAnswerShown ? (
                        <button
                            type="button"
                            className={styles.showAnswerButton}
                            onClick={() => showAnswer().catch((error) => console.error("Failed to show answer:", error))}
                            title="Show answer (Space)"
                        >
                            Show Answer
                        </button>
                    ) : (
                        ([1, 2, 3, 4] as FlashcardRating[]).map((rating) => (
                            <div key={rating} className={styles.answerChoice}>
                                <span className={styles.interval}>{props.intervalLabels[rating]}</span>
                                <button
                                    type="button"
                                    className={`${styles.answerButton} ${styles[`rating${rating}`]} ${rating === suggestedRating ? styles.suggested : ""}`}
                                    onClick={() => answer(rating)}
                                    disabled={props.isSaving}
                                    title={`${RATING_LABELS[rating]} (${rating}${rating === suggestedRating ? ", Space" : ""})`}
                                >
                                    {RATING_LABELS[rating]}
                                </button>
                            </div>
                        ))
                    )}
                </div>

                <div className={styles.sideButtons}>
                    <button type="button" className={styles.secondaryButton} onClick={props.onEdit} title="Edit this note (E)">
                        Edit
                    </button>
                    <button type="button" className={styles.secondaryButton} onClick={replay} title="Replay audio (R)">
                        Replay
                    </button>
                </div>
            </div>
        </div>
    );
}
