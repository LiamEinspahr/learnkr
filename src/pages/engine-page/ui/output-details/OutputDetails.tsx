/* What a generated sentence is made of: the learner notes under an output, and the full detail modal. */

import Modal from "../../../../components/modal/Modal";
import type { EngineOutputSlotDetail } from "../../../../engine/structure/engine-output/EngineOutputSlotDetail";
import styles from "../../EnginePage.module.css";
import { describeSlotNoteValue, describeSlotSource } from "../../engineEditorForms";
import type { EngineOutputView } from "../../engineEditorTypes";
import { exclusionReasonLabels } from "../../engineEditorOptions";

/* What the sentence has to teach, beside the words that earned it. Renders nothing at all when
no slot in this generation carries a note, which is the common case — an empty heading under
every sentence would train the reader to stop looking. */
export function OutputLearnerNotes({ slotDetails }: { slotDetails: EngineOutputSlotDetail[] }) {
    const noteRows = slotDetails.flatMap((detail) =>
        detail.learnerNotes.map((note, index) => ({
            key: `${detail.slotId}-${index}`,
            value: describeSlotNoteValue(detail),
            note,
        }))
    );

    if (noteRows.length === 0) {
        return null;
    }

    return (
        <div className={styles.outputNotes}>
            {noteRows.map((row) => (
                <p key={row.key} className={styles.outputNoteRow}>
                    <span className={styles.outputNoteValue}>{row.value}</span>
                    <span className={styles.outputNoteText}>{row.note}</span>
                </p>
            ))}
        </div>
    );
}

/* One generation, opened up. The sentence is the visible half of the roll; this is the other
half — which pattern produced it, what each slot was filled with, and what the empty spaces in it
used to be. */
export function OutputDetailModal({ output, onClose }: { output: EngineOutputView; onClose: () => void }) {
    const rolledVariants = Object.entries(output.activeVariants);

    return (
        <Modal
            isOpen
            onClose={onClose}
            title="Output Detail"
            footer={
                <button type="button" className={styles.secondaryButton} onClick={onClose}>
                    Close
                </button>
            }
        >
            <div className={styles.outputDetail}>
                <div className={styles.outputMeta}>
                    <span>
                        {output.patternId}
                        {output.constructionType === "" ? "" : ` · ${output.constructionType}`}
                    </span>
                    <span className={output.isComplete ? styles.completeBadge : styles.incompleteBadge}>
                        {output.isComplete ? "Complete" : "Incomplete"}
                    </span>
                </div>

                <p className={styles.detailKorean}>{output.korean}</p>
                <p className={styles.detailEnglish}>{output.english}</p>

                <div className={styles.detailBlock}>
                    <h3 className={styles.detailHeading}>Variants rolled</h3>
                    {rolledVariants.length === 0 ? (
                        <p className={styles.emptyText}>
                            None — no profile was active, so the pattern decided everything.
                        </p>
                    ) : (
                        <div className={styles.resolvedGrid}>
                            {rolledVariants.map(([group, value]) => (
                                <span key={group}>{group}: {value}</span>
                            ))}
                        </div>
                    )}
                </div>

                <div className={styles.detailBlock}>
                    <h3 className={styles.detailHeading}>Slots</h3>
                    {output.slotDetails.length === 0 ? (
                        <p className={styles.emptyText}>This pattern declares no slots.</p>
                    ) : (
                        <div className={styles.slotDetailList}>
                            {output.slotDetails.map((detail) => (
                                <div
                                    key={detail.slotId}
                                    className={detail.isIncluded ? styles.slotDetailRow : styles.slotDetailRowExcluded}
                                >
                                    <div className={styles.slotDetailHeader}>
                                        <strong>{detail.slotId}</strong>
                                        <small>
                                            {[
                                                detail.role,
                                                detail.category,
                                                detail.kind,
                                                detail.isRequired ? "required" : "optional",
                                            ].filter((part) => part !== "").join(" · ")}
                                        </small>
                                    </div>

                                    {detail.isIncluded ? (
                                        <div className={styles.slotDetailValues}>
                                            <span className={styles.slotDetailKorean}>
                                                {detail.korean === "" ? "(no text)" : detail.korean}
                                            </span>
                                            <span className={styles.slotDetailEnglish}>
                                                {detail.english === "" ? "(no text)" : detail.english}
                                            </span>
                                            <small className={styles.mutedLine}>{describeSlotSource(detail)}</small>
                                            {detail.learnerNotes.map((note, index) => (
                                                <small key={index} className={styles.slotDetailNote}>{note}</small>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className={styles.slotDetailExclusion}>
                                            {detail.exclusionReason === null
                                                ? "Left out"
                                                : exclusionReasonLabels[detail.exclusionReason]}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}
