import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Modal from "../modal/Modal";
import { ConfirmDialogContext, type ConfirmFunction, type ConfirmRequest } from "./ConfirmDialogContext";
import styles from "./ConfirmDialogProvider.module.css";

/* One dialog for every destructive action beneath it, handed out as a promise so a call site
reads as a guard clause rather than as a second callback:

    if (!await confirm({ title: "Delete pattern?" })) return;

Cancel is the focused button. The whole point is that a delete cannot be reached by one stray
click, so the keyboard default must not be the destructive half either. */
export default function ConfirmDialogProvider({ children }: { children: ReactNode }) {
    const [request, setRequest] = useState<ConfirmRequest | null>(null);
    const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

    const confirm = useCallback<ConfirmFunction>((nextRequest) => {
        return new Promise<boolean>((resolve) => {
            /* A second request while one is open cancels the first rather than orphaning its
            promise, so no caller is left awaiting an answer that can never arrive. */
            resolveRef.current?.(false);
            resolveRef.current = resolve;
            setRequest(nextRequest);
        });
    }, []);

    const settle = useCallback((confirmed: boolean) => {
        resolveRef.current?.(confirmed);
        resolveRef.current = null;
        setRequest(null);
    }, []);

    /* This dialog usually opens on top of an editor modal, and every Modal registers its own
    Escape handler on document. Left alone, one Escape would cancel the confirmation AND close
    the editor underneath, discarding every unsaved edit in it — the precise loss this dialog
    exists to prevent. Intercepting in the capture phase and stopping the event dead means the
    topmost dialog is the only one that hears it. */
    useEffect(() => {
        if (request === null) return;

        function handleEscape(event: KeyboardEvent) {
            if (event.key !== "Escape") return;

            event.preventDefault();
            event.stopImmediatePropagation();
            settle(false);
        }

        document.addEventListener("keydown", handleEscape, true);

        return () => document.removeEventListener("keydown", handleEscape, true);
    }, [request, settle]);

    return (
        <ConfirmDialogContext.Provider value={confirm}>
            {children}
            <Modal
                isOpen={request !== null}
                onClose={() => settle(false)}
                title={request?.title ?? ""}
                footer={
                    <div className={styles.actions}>
                        <button
                            type="button"
                            className={styles.cancelButton}
                            onClick={() => settle(false)}
                            autoFocus
                        >
                            {request?.cancelLabel ?? "Cancel"}
                        </button>
                        <button
                            type="button"
                            className={styles.confirmButton}
                            onClick={() => settle(true)}
                        >
                            {request?.confirmLabel ?? "Delete"}
                        </button>
                    </div>
                }
            >
                {request?.message === undefined
                    ? <p className={styles.message}>This cannot be undone.</p>
                    : <div className={styles.message}>{request.message}</div>}
            </Modal>
        </ConfirmDialogContext.Provider>
    );
}
