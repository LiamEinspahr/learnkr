import { useEffect, useState } from "react";
import { auth } from "../../lib/firebase";
import { loadEngineRuntime } from "../../services/engineService";
import type { EngineRuntime } from "../../flashcards/cycle/engine/EngineCardGeneration";

/* The sentence engine for engine flashcards, loaded only when something on the page needs it
(isNeeded), since most pages show no engine cards at all. */
export function useEngineRuntime(isNeeded: boolean): { error: string | null; runtime: EngineRuntime | null } {
    const [state, setState] = useState<{ error: string | null; runtime: EngineRuntime | null }>({ error: null, runtime: null });

    useEffect(() => {
        const user = auth.currentUser;

        if (!isNeeded || !user) {
            return undefined;
        }

        let isActive = true;

        loadEngineRuntime(user.uid)
            .then((runtime) => {
                if (isActive) {
                    setState({ error: null, runtime });
                }
            })
            .catch((loadError) => {
                console.error("Failed to load the sentence engine:", loadError);

                if (isActive) {
                    setState({ error: "The sentence engine could not be loaded, so engine cards are held back.", runtime: null });
                }
            });

        return () => {
            isActive = false;
        };
    }, [isNeeded]);

    return state;
}
