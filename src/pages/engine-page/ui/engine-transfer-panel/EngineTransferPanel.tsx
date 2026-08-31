import { useMemo, useRef, useState, type DragEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import { serializeEngineConfig, type EngineConfigPayload } from "../../../../services/engineService";
import {
    buildTransferFile,
    buildTransferFileName,
    countSectionItems,
    listTransferSections,
    parseTransferFile,
    planImport,
    stringifyTransferFile,
    type EngineTransferFile,
    type TransferSection,
} from "../../engineTransfer";
import styles from "./EngineTransferPanel.module.css";

type EngineTransferPanelProps = {
    payload: EngineConfigPayload;
    onImport: (next: EngineConfigPayload) => void;
};

/* Deselection rather than selection is what is tracked, so everything is on by default and a
config list added later is included in a backup instead of quietly missing from it. */
function isSelected(deselectedIds: string[], section: TransferSection): boolean {
    return !deselectedIds.includes(section.id);
}

function selectedIdsOf(sections: TransferSection[], deselectedIds: string[]): string[] {
    return sections.filter((section) => isSelected(deselectedIds, section)).map((section) => section.id);
}

export default function EngineTransferPanel({ payload, onImport }: EngineTransferPanelProps) {
    const [deselectedExportIds, setDeselectedExportIds] = useState<string[]>([]);
    const [previewJson, setPreviewJson] = useState<string | null>(null);
    const [hasCopied, setHasCopied] = useState(false);

    const [isDraggingOver, setIsDraggingOver] = useState(false);
    const [importFile, setImportFile] = useState<EngineTransferFile | null>(null);
    const [importFileName, setImportFileName] = useState("");
    const [importError, setImportError] = useState("");
    const [deselectedImportIds, setDeselectedImportIds] = useState<string[]>([]);
    const [appliedSummary, setAppliedSummary] = useState("");
    const fileInputRef = useRef<HTMLInputElement>(null);

    const configDocument = useMemo(() => serializeEngineConfig(payload), [payload]);
    const exportSections = useMemo(() => listTransferSections(configDocument), [configDocument]);
    const selectedExportIds = selectedIdsOf(exportSections, deselectedExportIds);

    const importSections = useMemo(() => {
        if (importFile === null) return [];

        return listTransferSections(importFile).filter(
            (section) => countSectionItems(importFile, section) > 0
        );
    }, [importFile]);

    const selectedImportIds = useMemo(
        () => selectedIdsOf(importSections, deselectedImportIds),
        [importSections, deselectedImportIds]
    );

    const plan = useMemo(() => {
        if (importFile === null) return null;

        return planImport(payload, importFile, selectedImportIds);
    }, [payload, importFile, selectedImportIds]);

    function toggleExportSection(section: TransferSection) {
        setDeselectedExportIds((currentIds) => isSelected(currentIds, section)
            ? [...currentIds, section.id]
            : currentIds.filter((id) => id !== section.id)
        );
    }

    function toggleImportSection(section: TransferSection) {
        setDeselectedImportIds((currentIds) => isSelected(currentIds, section)
            ? [...currentIds, section.id]
            : currentIds.filter((id) => id !== section.id)
        );
    }

    function downloadExport() {
        const file = buildTransferFile(payload, selectedExportIds);
        const blob = new Blob([stringifyTransferFile(file)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = window.document.createElement("a");

        link.href = url;
        link.download = buildTransferFileName();
        link.click();

        URL.revokeObjectURL(url);
    }

    function showExportJson() {
        setPreviewJson(stringifyTransferFile(buildTransferFile(payload, selectedExportIds)));
        setHasCopied(false);
    }

    async function copyPreviewJson() {
        if (previewJson === null) return;

        try {
            await navigator.clipboard.writeText(previewJson);
            setHasCopied(true);
        } catch {
            /* Clipboard access can be refused; the textarea is selectable either way. */
            setHasCopied(false);
        }
    }

    function loadImportText(text: string, name: string) {
        const result = parseTransferFile(text);

        setImportFileName(name);
        setAppliedSummary("");

        if (!result.ok) {
            setImportError(result.error);
            setImportFile(null);
            return;
        }

        setImportError("");
        setImportFile(result.file);
        setDeselectedImportIds([]);
    }

    function readDroppedFile(file: File) {
        file.text()
            .then((text) => loadImportText(text, file.name))
            .catch(() => {
                setImportFileName(file.name);
                setImportError("Could not read that file.");
                setImportFile(null);
            });
    }

    function handleDrop(event: DragEvent<HTMLDivElement>) {
        event.preventDefault();
        setIsDraggingOver(false);

        const file = event.dataTransfer.files[0];

        if (file === undefined) return;

        readDroppedFile(file);
    }

    function clearImport() {
        setImportFile(null);
        setImportFileName("");
        setImportError("");
        setDeselectedImportIds([]);

        if (fileInputRef.current !== null) {
            fileInputRef.current.value = "";
        }
    }

    function applyImport() {
        if (plan === null) return;

        onImport(plan.result);
        setAppliedSummary(
            `Added ${plan.addedCount} item${plan.addedCount === 1 ? "" : "s"}, kept ${plan.skippedCount} existing.`
        );
        clearImport();
    }

    return (
        <section className={styles.transferPanel}>
            <section className={styles.block}>
                <header className={styles.blockHeader}>
                    <h3>Export</h3>
                    <p className={styles.mutedLine}>
                        Everything is selected by default, which makes the download a full, restorable backup.
                    </p>
                </header>

                <div className={styles.sectionActions}>
                    <button type="button" className={styles.secondaryButton} onClick={() => setDeselectedExportIds([])}>
                        Select all
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => setDeselectedExportIds(exportSections.map((section) => section.id))}
                    >
                        Select none
                    </button>
                </div>

                <div className={styles.sectionGrid}>
                    {exportSections.map((section) => (
                        <label key={section.id} className={styles.sectionCheckbox}>
                            <input
                                type="checkbox"
                                checked={isSelected(deselectedExportIds, section)}
                                onChange={() => toggleExportSection(section)}
                            />
                            <span>{section.label}</span>
                            <small>{countSectionItems(configDocument, section)}</small>
                        </label>
                    ))}
                </div>

                <div className={styles.blockActions}>
                    <button
                        type="button"
                        className={styles.primaryButton}
                        disabled={selectedExportIds.length === 0}
                        onClick={downloadExport}
                    >
                        Download JSON
                    </button>
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        disabled={selectedExportIds.length === 0}
                        onClick={showExportJson}
                    >
                        Show JSON
                    </button>
                </div>
            </section>

            <section className={styles.block}>
                <header className={styles.blockHeader}>
                    <h3>Import</h3>
                    <p className={styles.mutedLine}>
                        Nothing is overwritten or deleted. An id that already exists keeps what you have and the
                        incoming copy is dropped.
                    </p>
                </header>

                <div
                    className={isDraggingOver ? styles.dropZoneActive : styles.dropZone}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setIsDraggingOver(true);
                    }}
                    onDragLeave={() => setIsDraggingOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" && event.key !== " ") return;

                        event.preventDefault();
                        fileInputRef.current?.click();
                    }}
                >
                    <strong>Drop a .json file here</strong>
                    <span className={styles.mutedLine}>or click to browse</span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json,.json"
                        className={styles.hiddenInput}
                        onChange={(event) => {
                            const file = event.target.files?.[0];

                            if (file === undefined) return;

                            readDroppedFile(file);
                        }}
                    />
                </div>

                {appliedSummary !== "" && <p className={styles.successText}>{appliedSummary}</p>}
                {importError !== "" && <p className={styles.errorText}>{importError}</p>}

                {importFile !== null && plan !== null && (
                    <div className={styles.importReport}>
                        <div className={styles.reportHeader}>
                            <strong>{importFileName || "Pasted JSON"}</strong>
                            <button type="button" className={styles.secondaryButton} onClick={clearImport}>
                                Clear
                            </button>
                        </div>

                        <div className={styles.sectionGrid}>
                            {importSections.map((section) => (
                                <label key={section.id} className={styles.sectionCheckbox}>
                                    <input
                                        type="checkbox"
                                        checked={isSelected(deselectedImportIds, section)}
                                        onChange={() => toggleImportSection(section)}
                                    />
                                    <span>{section.label}</span>
                                    <small>{countSectionItems(importFile, section)}</small>
                                </label>
                            ))}
                        </div>

                        {plan.sections.length === 0 ? (
                            <p className={styles.emptyText}>No sections selected from this file.</p>
                        ) : (
                            <div className={styles.reportRows}>
                                {plan.sections.map((report) => (
                                    <div key={report.id} className={styles.reportRow}>
                                        <strong>{report.label}</strong>
                                        <span className={styles.addedCount}>+{report.added.length} new</span>
                                        <span className={styles.skippedCount}>
                                            {report.skipped.length} already here
                                        </span>
                                        {report.skipped.length > 0 && (
                                            <span className={styles.mutedLine}>
                                                kept: {summarizeNames(report.skipped)}
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {plan.dangling.length > 0 && (
                            <div className={styles.danglingBlock}>
                                <strong>
                                    {plan.dangling.length} reference{plan.dangling.length === 1 ? "" : "s"} in the
                                    new items point at things this config does not have
                                </strong>
                                <p className={styles.mutedLine}>
                                    Import still works; those fields just will not resolve until the missing pieces
                                    exist.
                                </p>
                                <ul className={styles.danglingList}>
                                    {plan.dangling.slice(0, 25).map((reference, index) => (
                                        <li key={`${reference.source}-${reference.field}-${reference.missing}-${index}`}>
                                            <code>{reference.source}</code> · {reference.field} → missing{" "}
                                            <code>{reference.missing}</code>
                                        </li>
                                    ))}
                                </ul>
                                {plan.dangling.length > 25 && (
                                    <p className={styles.mutedLine}>+{plan.dangling.length - 25} more</p>
                                )}
                            </div>
                        )}

                        <div className={styles.blockActions}>
                            <button
                                type="button"
                                className={styles.primaryButton}
                                disabled={plan.addedCount === 0}
                                onClick={applyImport}
                            >
                                Apply — add {plan.addedCount} item{plan.addedCount === 1 ? "" : "s"}
                            </button>
                        </div>
                    </div>
                )}
            </section>

            <Modal
                isOpen={previewJson !== null}
                onClose={() => setPreviewJson(null)}
                title="Export JSON"
                footer={
                    <div className={styles.blockActions}>
                        <button type="button" className={styles.primaryButton} onClick={copyPreviewJson}>
                            {hasCopied ? "Copied" : "Copy to clipboard"}
                        </button>
                        <button type="button" className={styles.secondaryButton} onClick={() => setPreviewJson(null)}>
                            Close
                        </button>
                    </div>
                }
            >
                <textarea
                    className={styles.jsonPreview}
                    readOnly
                    value={previewJson ?? ""}
                    onFocus={(event) => event.target.select()}
                    spellCheck={false}
                />
            </Modal>
        </section>
    );
}

function summarizeNames(names: string[]): string {
    if (names.length <= 4) {
        return names.join(", ");
    }

    return `${names.slice(0, 4).join(", ")} +${names.length - 4} more`;
}
