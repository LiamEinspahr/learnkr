import { createContext, type ReactNode } from "react";

export type ConfirmRequest = {
    title: string;
    message?: ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
};

/* Resolves true only when the destructive action is chosen. Escape, the backdrop and Cancel all
resolve false, so a caller that ignores nothing can treat every non-answer as "do not delete". */
export type ConfirmFunction = (request: ConfirmRequest) => Promise<boolean>;

export const ConfirmDialogContext = createContext<ConfirmFunction | null>(null);
