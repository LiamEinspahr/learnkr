import { useCallback, useEffect, useState } from "react";
import { auth } from "../../lib/firebase";
import { getFlashcardCollection } from "../../services/flashcardService";
import type { FlashcardCollection } from "../../services/flashcardService";

/* The session copy of the flashcard collection for an editing page. Every save in
flashcardService updates the session copy, so after saving a page calls refresh() to pick up the
result — that costs no Firestore reads. */
export function useFlashcardCollection() {
    const [collection, setCollection] = useState<FlashcardCollection | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback((forceFullRefresh: boolean) => {
        const user = auth.currentUser;

        if (!user) {
            return Promise.resolve();
        }

        return getFlashcardCollection(user.uid, { forceFullRefresh })
            .then((loaded) => {
                setCollection(loaded);
                setError(null);
            })
            .catch((loadError) => {
                console.error("Failed to load flashcards:", loadError);
                setError("Failed to load flashcards.");
            });
    }, []);

    useEffect(() => {
        load(false).catch(console.error);
    }, [load]);

    const refresh = useCallback(() => load(false), [load]);

    return { collection, error, refresh };
}
