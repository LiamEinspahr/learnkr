import { useEffect, useMemo, useState } from "react";
import CardFrame from "../card-frame/CardFrame";
import { buildCardFrameDocument, prepareCardSides } from "../card-frame/cardFrameDocument";
import type { CardFrameStores } from "../card-frame/cardFrameDocument";
import { extractMediaReferences, resolveMediaForDisplay } from "../../flashcards/anki/AnkiMediaReferences";
import { escapeHtml, renderCard } from "../../flashcards/cycle/template/TemplateRenderer";
import { generateEngineCardContent } from "../../flashcards/cycle/engine/EngineCardGeneration";
import { useEngineRuntime } from "./useEngineRuntime";
import { getQuizOrder } from "../../flashcards/cycle/quiz/QuizRendering";
import { createNewCard } from "../../flashcards/structure/FlashcardCard";
import type { FlashcardNote } from "../../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../../flashcards/structure/FlashcardNotetype";
import { auth } from "../../lib/firebase";
import { getMediaUrls } from "../../services/mediaService";
import styles from "./CardPreview.module.css";

type CardPreviewProps = {
    deckName: string;
    note: FlashcardNote;
    notetype: FlashcardNotetype;
    side: "question" | "answer";
    /* A template id, or "c1", "c2"… for a cloze notetype. */
    templateId: string;
};

const EMPTY_STORES: CardFrameStores = { local: {}, session: {} };

/* A card exactly as the review screen would draw it — same renderer, same sandboxed frame — for
the template editor and the note editor. Nothing is autoplayed; the play buttons work. */
export default function CardPreview({ deckName, note, notetype, side, templateId }: CardPreviewProps) {
    const isEngine = notetype.kind === "engine";
    const engine = useEngineRuntime(isEngine);
    /* Bumped by "Another sentence", which is part of the seed. */
    const [round, setRound] = useState(0);
    const rendered = useMemo(() => {
        const card = createNewCard({ deckId: "", noteId: note.id, notetypeId: notetype.id, now: new Date(0), position: 0, templateId });

        if (isEngine) {
            const content = engine.runtime
                ? generateEngineCardContent({ card, note, notetype, runtime: engine.runtime, seed: `preview:${note.id}:${templateId}:${round}` })
                : { message: engine.error ?? "Loading the sentence engine…", status: "unavailable" as const };

            if (content.status === "unavailable") {
                const message = `<div class="anki-template-error">${escapeHtml(content.message)}</div>`;

                return { answer: message, css: notetype.css, question: message, quizzes: [], typeAnswerField: null };
            }

            return renderCard({ card, deckName, fieldsByName: content.fieldsByName, note, notetype });
        }

        return renderCard({ card, deckName, note, notetype });
    }, [deckName, note, notetype, templateId, isEngine, engine.runtime, engine.error, round]);

    const mediaNames = useMemo(
        () => [...new Set([rendered.question, rendered.answer, ...rendered.quizzes.map((quiz) => quiz.value)].flatMap((html) => extractMediaReferences(html)))].sort(),
        [rendered]
    );
    const mediaKey = mediaNames.join("\n");
    const [media, setMedia] = useState<{ key: string; urls: Map<string, string> }>({ key: "", urls: new Map() });

    useEffect(() => {
        const user = auth.currentUser;

        if (!user || mediaKey === "") {
            return undefined;
        }

        let isActive = true;

        getMediaUrls(user.uid, mediaKey.split("\n"))
            .catch(() => new Map<string, string>())
            .then((urls) => {
                if (isActive) {
                    setMedia({ key: mediaKey, urls });
                }
            });

        return () => {
            isActive = false;
        };
    }, [mediaKey]);

    const isMediaReady = mediaKey === "" || media.key === mediaKey;

    /* Quizzes are drawn in written order, and the back shows the answer key rather than a result. */
    const documentHtml = useMemo(() => {
        const quizzes = rendered.quizzes.map((quiz) => ({ ...quiz, value: resolveMediaForDisplay(quiz.value, media.urls) }));
        const sides = prepareCardSides(
            resolveMediaForDisplay(rendered.question, media.urls),
            resolveMediaForDisplay(rendered.answer, media.urls),
            null,
            { orders: quizzes.map((quiz) => getQuizOrder({ ...quiz, isFixedOrder: true }, "")), responses: null, specs: quizzes }
        );

        return buildCardFrameDocument({
            autoplaySides: [],
            avItems: sides.avItems,
            css: rendered.css,
            html: side === "question" ? sides.questionHtml : sides.answerHtml,
            stores: EMPTY_STORES,
        });
    }, [rendered, media.urls, side]);

    return (
        <>
            <div className={styles.preview}>
                {isMediaReady ? <CardFrame documentHtml={documentHtml} stores={EMPTY_STORES} /> : <p className={styles.loading}>Loading media…</p>}
            </div>
            {isEngine && engine.runtime && (
                <button type="button" className={styles.another} onClick={() => setRound(round + 1)}>Another sentence</button>
            )}
        </>
    );
}
