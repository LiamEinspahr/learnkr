/* How close the stored engine config is to Firestore's per-document limit. */

import { formatStorageBytes, getLargestStoredDocument, type EngineConfigStorageReport } from "../../../../services/engineService";
import styles from "../../EnginePage.module.css";

/* From this share of Firestore's document limit, the size line turns into a warning, early
enough to act before saves start being refused. */
const STORAGE_WARNING_SHARE = 0.8;

/* Patterns are stored one per document, so the main document and the largest pattern are the
two that can approach the limit. */
export function StorageUsage({ report }: { report: EngineConfigStorageReport }) {
    const largest = getLargestStoredDocument(report);
    const isWarning = largest.bytes / report.limitBytes >= STORAGE_WARNING_SHARE;
    const percentOfLimit = (bytes: number) => `${Math.round((bytes / report.limitBytes) * 100)}%`;

    return (
        <p className={isWarning ? styles.storageWarning : styles.persistenceStatus}>
            Stored size: config {formatStorageBytes(report.mainDocumentBytes)} ({percentOfLimit(report.mainDocumentBytes)})
            {report.largestPattern
                ? `, largest pattern ${formatStorageBytes(report.largestPattern.bytes)} (${percentOfLimit(report.largestPattern.bytes)})`
                : ""}
            {` of the ${formatStorageBytes(report.limitBytes)} per-document limit`}
            {isWarning ? ` - ${largest.label} is nearing it; saves above it will be refused.` : ""}
        </p>
    );
}
