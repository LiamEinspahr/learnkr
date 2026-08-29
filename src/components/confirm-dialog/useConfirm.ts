import { useContext } from "react";
import { ConfirmDialogContext, type ConfirmFunction } from "./ConfirmDialogContext";

export function useConfirm(): ConfirmFunction {
    const confirm = useContext(ConfirmDialogContext);

    if (confirm === null) {
        throw new Error("useConfirm must be called inside a ConfirmDialogProvider.");
    }

    return confirm;
}
