import { useEffect, useMemo, useState } from "react";
import CardFrame from "../card-frame/CardFrame";
import { buildCardFrameDocument, prepareCardSides } from "../card-frame/cardFrameDocument";
import type { CardFrameStores } from "../card-frame/cardFrameDocument";
import { extractMediaReferences, resolveMediaForDisplay } from "../../flashcards/anki/AnkiMediaReferences";
import { renderCard } from "../../flashcards/cycle/template/TemplateRenderer";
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
    const rendered = useMemo(() => {
        const card = createNewCard({ deckId: "", noteId: note.id, notetypeId: notetype.id, now: new Date(0), position: 0, templateId });

        return renderCard({ card, deckName, note, notetype });
    }, [deckName, note, notetype, templateId]);

    const mediaNames = useMemo(
        () => [...new Set([...extractMediaReferences(rendered.question), ...extractMediaReferences(rendered.answer)])].sort(),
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

    const documentHtml = useMemo(() => {
        const sides = prepareCardSides(
            resolveMediaForDisplay(rendered.question, media.urls),
            resolveMediaForDisplay(rendered.answer, media.urls),
            null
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
        <div className={styles.preview}>
            {isMediaReady ? <CardFrame documentHtml={documentHtml} stores={EMPTY_STORES} /> : <p className={styles.loading}>Loading media…</p>}
        </div>
    );
}
