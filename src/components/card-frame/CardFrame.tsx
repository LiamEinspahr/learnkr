import { useEffect, useImperativeHandle, useRef } from "react";
import type { Ref } from "react";
import type { CardFrameStores } from "./cardFrameDocument";
import styles from "./CardFrame.module.css";

export type CardFrameHandle = {
    focusTypeAnswer: () => void;
    /* Resolves with the typed answer, or null when the card has no type-in box. */
    requestTypedAnswer: () => Promise<string | null>;
    /* "q" question audio, "a" answer audio, "Q" question audio repeated on the answer side. */
    replayAudio: (sides: Array<"q" | "a" | "Q">) => void;
    stopAudio: () => void;
};

export type CardFrameKey = { alt: boolean; ctrl: boolean; key: string; shift: boolean };

type CardFrameProps = {
    documentHtml: string;
    onKey?: (key: CardFrameKey) => void;
    onStoresChange?: (stores: CardFrameStores) => void;
    onTypeAnswerEnter?: () => void;
    ref?: Ref<CardFrameHandle>;
    stores: CardFrameStores;
};

/* Messages are only accepted from this frame's own window, so another frame on the page (or a
card that opened a window) cannot drive the review screen. */
export default function CardFrame({ documentHtml, onKey, onStoresChange, onTypeAnswerEnter, ref, stores }: CardFrameProps) {
    const frameRef = useRef<HTMLIFrameElement>(null);
    const pendingTypedRef = useRef<((value: string | null) => void) | null>(null);
    const storesRef = useRef(stores);
    const handlersRef = useRef({ onKey, onStoresChange, onTypeAnswerEnter });

    useEffect(() => {
        storesRef.current = stores;
        handlersRef.current = { onKey, onStoresChange, onTypeAnswerEnter };
    });

    useEffect(() => {
        function handleMessage(event: MessageEvent) {
            if (!frameRef.current || event.source !== frameRef.current.contentWindow) {
                return;
            }

            const data = event.data ?? {};

            if (data.type === "cardFrame:key") {
                handlersRef.current.onKey?.(data as CardFrameKey);
            } else if (data.type === "cardFrame:typeEnter") {
                handlersRef.current.onTypeAnswerEnter?.();
            } else if (data.type === "cardFrame:typed") {
                pendingTypedRef.current?.(typeof data.value === "string" ? data.value : null);
                pendingTypedRef.current = null;
            } else if (data.type === "cardFrame:storage" && (data.kind === "session" || data.kind === "local") && typeof data.data === "object") {
                const next = { ...storesRef.current, [data.kind]: data.data as Record<string, string> };

                storesRef.current = next;
                handlersRef.current.onStoresChange?.(next);
            }
        }

        window.addEventListener("message", handleMessage);

        return () => window.removeEventListener("message", handleMessage);
    }, []);

    useImperativeHandle(ref, () => {
        const post = (message: object) => frameRef.current?.contentWindow?.postMessage(message, "*");

        return {
            focusTypeAnswer: () => post({ type: "cardFrame:focusType" }),
            replayAudio: (sides) => post({ type: "cardFrame:replay", sides }),
            requestTypedAnswer: () =>
                new Promise((resolve) => {
                    pendingTypedRef.current = resolve;
                    post({ type: "cardFrame:getTyped" });
                    /* A card whose frame never answers (no bridge, or a crashed template) must not
                    hang the review screen. */
                    window.setTimeout(() => {
                        if (pendingTypedRef.current === resolve) {
                            pendingTypedRef.current = null;
                            resolve(null);
                        }
                    }, 500);
                }),
            stopAudio: () => post({ type: "cardFrame:stopAudio" }),
        };
    }, []);

    return (
        <iframe
            ref={frameRef}
            className={styles.frame}
            title="Flashcard"
            sandbox="allow-scripts allow-popups"
            allow="autoplay"
            srcDoc={documentHtml}
        />
    );
}
