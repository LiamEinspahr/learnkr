/* Checks the pattern editor shows beside its templates: slot order problems and placeholders
that do not match a slot. */

import styles from "../../EnginePage.module.css";
import type { PatternFormState, SlotFormState } from "../../engineEditorTypes";
import { getMissingSlotIds, getSlotOrderProblems, getUnreferencedSlotIds } from "../../engineEditorForms";

export function SlotOrderWarnings({ slots }: { slots: SlotFormState[] }) {
    const problems = getSlotOrderProblems(slots);

    if (problems.length === 0) {
        return null;
    }

    return (
        <div className={styles.templateReconciliation}>
            <div className={styles.templateReconciliationRow}>
                <span>
                    {problems.length === 1
                        ? "1 dependency cannot be read:"
                        : `${problems.length} dependencies cannot be read:`}
                </span>
                {problems.map((problem) => (
                    <span key={`${problem.slotId}-${problem.field}`} className={styles.chip}>
                        {problem.slotId} · {problem.field} → {problem.referencedSlotId}
                        {problem.reason === "missing" ? " (no such slot)" : " (below it)"}
                    </span>
                ))}
                <span className={styles.templateReconciliationHint}>
                    These slots will never appear. Move them below what they depend on, or repoint
                    the field.
                </span>
            </div>
        </div>
    );
}

export function TemplateReconciliation({
    form,
    onAddMissingSlots,
}: {
    form: PatternFormState;
    onAddMissingSlots: () => void;
}) {
    const missingSlotIds = getMissingSlotIds(form);
    const unreferencedSlotIds = getUnreferencedSlotIds(form);

    if (missingSlotIds.length === 0 && unreferencedSlotIds.length === 0) {
        return null;
    }

    return (
        <div className={styles.templateReconciliation}>
            {missingSlotIds.length > 0 ? (
                <div className={styles.templateReconciliationRow}>
                    <span>
                        {missingSlotIds.length === 1
                            ? "1 placeholder has no slot:"
                            : `${missingSlotIds.length} placeholders have no slot:`}
                    </span>
                    {missingSlotIds.map((slotId) => (
                        <span key={slotId} className={styles.chip}>{slotId}</span>
                    ))}
                    <button type="button" className={styles.secondaryButton} onClick={onAddMissingSlots}>
                        {missingSlotIds.length === 1 ? "Add it" : "Add them"}
                    </button>
                </div>
            ) : null}
            {unreferencedSlotIds.length > 0 ? (
                <div className={styles.templateReconciliationRow}>
                    <span>
                        {unreferencedSlotIds.length === 1
                            ? "1 slot is in no template:"
                            : `${unreferencedSlotIds.length} slots are in no template:`}
                    </span>
                    {unreferencedSlotIds.map((slotId) => (
                        <span key={slotId} className={styles.chip}>{slotId}</span>
                    ))}
                    <span className={styles.templateReconciliationHint}>
                        Check for a typo — these contribute nothing.
                    </span>
                </div>
            ) : null}
        </div>
    );
}

export function TemplateWithSlotChips({ template, className }: { template: string; className: string }) {
    const parts = template.split(/(\{[^}]+\})/g).filter((part) => part.length > 0);

    return (
        <p className={`${className} ${styles.templateChipLine}`}>
            {parts.map((part, index) => {
                const isSlot = part.startsWith("{") && part.endsWith("}");
                const label = isSlot ? part.slice(1, -1) : part;

                return isSlot ? (
                    <span key={`${part}-${index}`} className={styles.templateSlotChip}>{label}</span>
                ) : (
                    <span key={`${part}-${index}`}>{part}</span>
                );
            })}
        </p>
    );
}
