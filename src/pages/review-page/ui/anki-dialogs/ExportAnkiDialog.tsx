import { useState } from "react";
import Modal from "../../../../components/modal/Modal";
import { auth } from "../../../../lib/firebase";
import { exportAnkiPackageFile } from "../../../../services/ankiPackageService";
import type { AnkiExportResult } from "../../../../services/ankiPackageService";
import type { FlashcardDeck } from "../../../../flashcards/structure/FlashcardDeck";
import styles from "./AnkiDialogs.module.css";

type ExportAnkiDialogProps = {
    decks: FlashcardDeck[];
    isOpen: boolean;
    onClose: () => void;
};

const ALL_DECKS = "";

/* Exports an .apkg that desktop Anki (2.1.50 or newer) can import. Engine cards are always left
out, since Anki cannot run the sentence engine, and so are quiz cards, which use template filters
Anki does not have. */
export default function ExportAnkiDialog({ decks, isOpen, onClose }: ExportAnkiDialogProps) {
    const [deckId, setDeckId] = useState(ALL_DECKS);
    const [withScheduling, setWithScheduling] = useState(false);
    const [withMedia, setWithMedia] = useState(true);
    const [isExporting, setIsExporting] = useState(false);
    const [progress, setProgress] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<AnkiExportResult | null>(null);

    function handleClose() {
        if (isExporting) {
            return;
        }

        setResult(null);
        setError(null);
        setProgress("");
        onClose();
    }

    async function handleExport() {
        const user = auth.currentUser;

        if (!user) {
            return;
        }

        setIsExporting(true);
        setError(null);
        setResult(null);

        try {
            const exported = await exportAnkiPackageFile(user.uid, { deckId: deckId || null, withMedia, withScheduling }, setProgress);
            const url = URL.createObjectURL(new Blob([exported.bytes as BlobPart], { type: "application/octet-stream" }));
            const link = document.createElement("a");

            link.href = url;
            link.download = exported.fileName;
            document.body.append(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
            setResult(exported);
        } catch (exportError) {
            console.error("Anki export failed:", exportError);
            setError(exportError instanceof Error ? exportError.message : "The export failed.");
        } finally {
            setIsExporting(false);
            setProgress("");
        }
    }

    const sortedDecks = [...decks].sort((a, b) => a.name.localeCompare(b.name));
    const footer = result ? (
        <button type="button" className={styles.primaryButton} onClick={handleClose}>Done</button>
    ) : (
        <>
            <button type="button" className={styles.secondaryButton} onClick={handleClose} disabled={isExporting}>Cancel</button>
            <button type="button" className={styles.primaryButton} onClick={() => { handleExport().catch(console.error); }} disabled={isExporting}>
                {isExporting ? "Exporting…" : "Export"}
            </button>
        </>
    );

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Export to Anki" footer={footer} closeOnBackdropClick={!isExporting}>
            <div className={styles.body}>
                {!result && (
                    <>
                        <label className={styles.field}>
                            <span className={styles.label}>Include</span>
                            <select className={styles.select} value={deckId} disabled={isExporting} onChange={(event) => setDeckId(event.target.value)}>
                                <option value={ALL_DECKS}>All decks</option>
                                {sortedDecks.map((deck) => (
                                    <option key={deck.id} value={deck.id}>{deck.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className={styles.checkbox}>
                            <input type="checkbox" checked={withScheduling} disabled={isExporting} onChange={(event) => setWithScheduling(event.target.checked)} />
                            Include scheduling and review history
                        </label>
                        <label className={styles.checkbox}>
                            <input type="checkbox" checked={withMedia} disabled={isExporting} onChange={(event) => setWithMedia(event.target.checked)} />
                            Include media
                        </label>
                        <p className={styles.help}>Engine cards are not exported — desktop Anki cannot generate their sentences.</p>
                        {progress && <p className={styles.progress}>{progress}</p>}
                        {error && <p className={styles.error}>{error}</p>}
                    </>
                )}

                {result && (
                    <>
                        <ul className={styles.summary}>
                            <li>Saved <b>{result.fileName}</b></li>
                            <li>{result.noteCount} notes, {result.cardCount} cards, {result.mediaFiles} media files</li>
                            {result.skippedEngineCards > 0 && <li>{result.skippedEngineCards} engine cards left out</li>}
                            {result.skippedQuizCards > 0 && <li>{result.skippedQuizCards} multiple-choice, select-all and fill-in-the-blanks cards left out (Anki cannot show them)</li>}
                        </ul>
                        {result.missingMedia.length > 0 && (
                            <p className={styles.warning}>{result.missingMedia.length} referenced media files were not found in storage and are not included.</p>
                        )}
                    </>
                )}
            </div>
        </Modal>
    );
}
