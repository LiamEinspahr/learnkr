import { useState } from "react";
import Modal from "../../../../components/modal/Modal";
import { auth } from "../../../../lib/firebase";
import { importAnkiPackageFile } from "../../../../services/ankiPackageService";
import type { AnkiImportResult } from "../../../../services/ankiPackageService";
import styles from "./AnkiDialogs.module.css";

type ImportAnkiDialogProps = {
    isOpen: boolean;
    onClose: () => void;
    onImported: () => void;
};

/* Imports an .apkg (deck package) or .colpkg (whole collection) exported from desktop Anki.
Re-importing the same file is safe: notes already here are matched by Anki's guid and skipped
(or updated if the Anki copy is newer), and media already uploaded is not uploaded again. */
export default function ImportAnkiDialog({ isOpen, onClose, onImported }: ImportAnkiDialogProps) {
    const [file, setFile] = useState<File | null>(null);
    const [withScheduling, setWithScheduling] = useState(true);
    const [isImporting, setIsImporting] = useState(false);
    const [progress, setProgress] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<AnkiImportResult | null>(null);

    function handleClose() {
        if (isImporting) {
            return;
        }

        setFile(null);
        setResult(null);
        setError(null);
        setProgress("");
        onClose();
    }

    async function handleImport() {
        const user = auth.currentUser;

        if (!user || !file) {
            return;
        }

        setIsImporting(true);
        setError(null);
        setResult(null);

        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const imported = await importAnkiPackageFile(user.uid, bytes, { withScheduling }, setProgress);

            setResult(imported);
            onImported();
        } catch (importError) {
            console.error("Anki import failed:", importError);
            setError(importError instanceof Error ? importError.message : "The import failed.");
        } finally {
            setIsImporting(false);
            setProgress("");
        }
    }

    const footer = result ? (
        <button type="button" className={styles.primaryButton} onClick={handleClose}>Done</button>
    ) : (
        <>
            <button type="button" className={styles.secondaryButton} onClick={handleClose} disabled={isImporting}>Cancel</button>
            <button type="button" className={styles.primaryButton} onClick={() => { handleImport().catch(console.error); }} disabled={!file || isImporting}>
                {isImporting ? "Importing…" : "Import"}
            </button>
        </>
    );

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Import Anki File" footer={footer} closeOnBackdropClick={!isImporting}>
            <div className={styles.body}>
                {!result && (
                    <>
                        <p className={styles.help}>
                            In desktop Anki, use File › Export and choose <b>Anki Collection Package (.colpkg)</b> for
                            everything, or <b>Anki Deck Package (.apkg)</b> for one deck, with media included.
                        </p>
                        <label className={styles.field}>
                            <span className={styles.label}>File</span>
                            <input
                                className={styles.fileInput}
                                type="file"
                                accept=".apkg,.colpkg"
                                disabled={isImporting}
                                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                            />
                        </label>
                        <label className={styles.checkbox}>
                            <input type="checkbox" checked={withScheduling} disabled={isImporting} onChange={(event) => setWithScheduling(event.target.checked)} />
                            Include scheduling and review history
                        </label>
                        {progress && <p className={styles.progress}>{progress}</p>}
                        {error && <p className={styles.error}>{error}</p>}
                    </>
                )}

                {result && (
                    <>
                        <ul className={styles.summary}>
                            <li>{result.notesAdded} notes added ({result.cardsAdded} cards)</li>
                            {result.notesUpdated > 0 && <li>{result.notesUpdated} existing notes updated</li>}
                            {result.notesSkipped > 0 && <li>{result.notesSkipped} notes already here, skipped</li>}
                            <li>{result.decksAdded} decks and {result.notetypesAdded} note types added</li>
                            {result.reviewLogEntries > 0 && <li>{result.reviewLogEntries} review history entries</li>}
                            <li>
                                {result.mediaUploaded} media files uploaded
                                {result.mediaReused > 0 && `, ${result.mediaReused} already stored`}
                            </li>
                        </ul>
                        {result.mediaFailed.length > 0 && (
                            <p className={styles.warning}>
                                {result.mediaFailed.length} media files could not be uploaded (is Cloud Storage enabled?). Your cards were
                                imported; import the same file again later to add the media.
                            </p>
                        )}
                        {result.mediaMissingFromPackage > 0 && (
                            <p className={styles.warning}>
                                {result.mediaMissingFromPackage} media files referenced by cards were not in the package. Export from Anki
                                with “Include media” checked to bring them.
                            </p>
                        )}
                    </>
                )}
            </div>
        </Modal>
    );
}
