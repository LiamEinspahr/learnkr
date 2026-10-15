import { useEffect, useReducer } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { auth } from "../../lib/firebase";
import { ensureFlashcardDefaults, fetchFlashcardCollection } from "../../services/flashcardService";
import { initialReviewPageState, reviewPageReducer } from "./reducer/ReviewPageReducer";
import DeckList from "./ui/deck-list/DeckList";
import ReviewSession from "./ui/review-session/ReviewSession";
import styles from "./ReviewPage.module.css";

/* /review lists decks with today's counts; /review/:deckId studies one deck (and its subdecks).
The collection is loaded once for both, so going from the list into a deck and back costs no
further reads — answers update the in-memory copy as they are saved. */
export default function ReviewPage() {
    const { deckId } = useParams<{ deckId?: string }>();
    const navigate = useNavigate();
    const [state, dispatch] = useReducer(reviewPageReducer, initialReviewPageState);

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;

        let isActive = true;

        fetchFlashcardCollection(user.uid)
            .then((collection) => ensureFlashcardDefaults(user.uid, collection))
            .then((collection) => {
                if (isActive) {
                    dispatch({ type: "SET_COLLECTION", payload: collection });
                }
            })
            .catch((error) => {
                console.error("Failed to load flashcards:", error);

                if (isActive) {
                    dispatch({ type: "SET_ERROR", payload: "Failed to load flashcards." });
                }
            });

        return () => {
            isActive = false;
        };
    }, []);

    return (
        <main className={`page ${styles.page}`}>
            <div className={`card ${styles.card}`}>
                {!deckId && (
                    <>
                        <h1 className={styles.title}>Review</h1>
                        <p className={`muted-text ${styles.description}`}>
                            Pick a deck to study. Counts show what is waiting today, within each deck's daily limits.
                        </p>
                    </>
                )}

                {state.loading && <p className={styles.status}>Loading...</p>}
                {state.error && <p className={styles.error}>{state.error}</p>}

                {!state.loading && !state.error && !deckId && (
                    <DeckList
                        cards={state.cards}
                        deckConfigs={state.deckConfigs}
                        decks={state.decks}
                        onStudy={(id) => navigate(`/review/${encodeURIComponent(id)}`)}
                    />
                )}

                {!state.loading && !state.error && deckId && (
                    <ReviewSession
                        deckId={deckId}
                        dispatch={dispatch}
                        onExit={() => navigate("/review")}
                        state={state}
                    />
                )}
            </div>
        </main>
    );
}
