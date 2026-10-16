import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ClipboardEvent, DragEvent, KeyboardEvent } from "react";
import { buildMediaMarkup, nameForPastedFile, pickRecordingFormat, timestamp, toDisplayHtml, toStoredHtml } from "./fieldMedia";
import type { StoredMedia } from "./fieldMedia";
import styles from "./FieldEditor.module.css";

type FieldEditorProps = {
    autoFocus?: boolean;
    /* Tooltip for the cloze button, which fill-in-the-blanks fields use as their Blank button. */
    clozeTitle?: string;
    /* A smaller editor for the cells of a choice list; its toolbar shows while it has focus. */
    compact?: boolean;
    description: string;
    /* Cloze notetypes get the cloze button and Ctrl+Shift+C. */
    getNextClozeNumber: (() => number) | null;
    label: string;
    onChange: (storedHtml: string) => void;
    /* Uploads a file and returns what it was stored as, or null if the upload failed. */
    onUpload: (file: File | Blob, name: string) => Promise<StoredMedia | null>;
    /* Filename → display URL, for every file the note refers to. Grows as files are added. */
    urlsByName: Map<string, string>;
    value: string;
};

/* One field of a note: a small rich-text editor, as in Anki — bold/italic/underline, super- and
subscript, pictures and audio from a file, paste or drag-and-drop, microphone recording, and the
raw HTML when that is easier. The stored value always uses bare media filenames. */
export default function FieldEditor(props: FieldEditorProps) {
    const { onChange, onUpload, urlsByName, value } = props;
    const editorRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const lastEmittedRef = useRef<string | null>(null);
    const savedRangeRef = useRef<Range | null>(null);
    const urlsRef = useRef(urlsByName);
    const display = useMemo(() => toDisplayHtml(value, urlsByName), [value, urlsByName]);
    const [isHtmlMode, setIsHtmlMode] = useState(() => !display.isSafeForRichEditing);
    const [status, setStatus] = useState<string | null>(null);
    const [recorder, setRecorder] = useState<{ startedAt: number; stop: () => void } | null>(null);
    const [recordingSeconds, setRecordingSeconds] = useState(0);

    useEffect(() => {
        urlsRef.current = urlsByName;
    }, [urlsByName]);

    /* The editable area is uncontrolled while it is being typed in: its HTML is only replaced when
    the value changes from outside (switching notes, the HTML view, a cloze inserted elsewhere). */
    useLayoutEffect(() => {
        const element = editorRef.current;

        if (!element || isHtmlMode || value === lastEmittedRef.current) {
            return;
        }

        element.innerHTML = display.html;
        lastEmittedRef.current = value;
    }, [display.html, isHtmlMode, value]);

    useEffect(() => {
        if (props.autoFocus) {
            editorRef.current?.focus();
        }
        // Focus only when the field first appears.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!recorder) {
            return undefined;
        }

        const timer = window.setInterval(() => setRecordingSeconds(Math.floor((Date.now() - recorder.startedAt) / 1000)), 500);

        return () => window.clearInterval(timer);
    }, [recorder]);

    function emit() {
        const element = editorRef.current;

        if (!element) {
            return;
        }

        const stored = toStoredHtml(element.innerHTML, urlsRef.current);

        lastEmittedRef.current = stored;
        onChange(stored);
    }

    function rememberSelection() {
        const selection = window.getSelection();

        if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
            savedRangeRef.current = selection.getRangeAt(0).cloneRange();
        }
    }

    /* Puts the caret back where it was before a toolbar button or file dialog took focus, or at
    the end of the field if it was never inside. */
    function restoreSelection() {
        const element = editorRef.current;
        const selection = window.getSelection();

        if (!element || !selection) {
            return;
        }

        element.focus();
        selection.removeAllRanges();

        if (savedRangeRef.current && element.contains(savedRangeRef.current.startContainer)) {
            selection.addRange(savedRangeRef.current);
        } else {
            const range = document.createRange();

            range.selectNodeContents(element);
            range.collapse(false);
            selection.addRange(range);
        }
    }

    function format(command: string) {
        restoreSelection();
        document.execCommand(command);
        emit();
    }

    function insertMedia(stored: StoredMedia) {
        const markup = buildMediaMarkup(stored.name, stored.url);

        /* The parent learns the new URL on its next render; the field is read back before that, so
        the URL must already be known here or it would be saved in place of the filename. */
        if (stored.url) {
            urlsRef.current = new Map(urlsRef.current).set(stored.name, stored.url);
        }

        if (isHtmlMode) {
            onChange(`${value}${markup.text ?? buildMediaMarkup(stored.name, null).html}`);
            return;
        }

        restoreSelection();

        if (markup.text !== null) {
            document.execCommand("insertText", false, markup.text);
        } else {
            document.execCommand("insertHTML", false, markup.html);
        }

        emit();
    }

    async function uploadAndInsert(files: Array<{ data: File | Blob; name: string }>) {
        for (const file of files) {
            setStatus(`Uploading ${file.name}…`);
            const stored = await onUpload(file.data, file.name);

            if (!stored) {
                setStatus(`Could not upload ${file.name}. Is Cloud Storage set up?`);
                return;
            }

            insertMedia(stored);
        }

        setStatus(null);
    }

    function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
        const files = [...event.clipboardData.files];

        event.preventDefault();

        if (files.length > 0) {
            rememberSelection();
            uploadAndInsert(files.map((file) => ({ data: file, name: nameForPastedFile(file) }))).catch(console.error);
            return;
        }

        /* Pasted text arrives without the page's formatting, as Anki does by default; line breaks
        are kept. */
        document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
        emit();
    }

    function handleDrop(event: DragEvent<HTMLDivElement>) {
        const files = [...event.dataTransfer.files];

        if (files.length === 0) {
            return;
        }

        event.preventDefault();
        rememberSelection();
        uploadAndInsert(files.map((file) => ({ data: file, name: file.name }))).catch(console.error);
    }

    function insertCloze(sameNumber: boolean) {
        if (!props.getNextClozeNumber) {
            return;
        }

        restoreSelection();
        const next = props.getNextClozeNumber();
        const number = sameNumber ? Math.max(1, next - 1) : next;
        const selected = window.getSelection()?.toString() ?? "";

        document.execCommand("insertText", false, `{{c${number}::${selected}}}`);
        emit();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "c" && props.getNextClozeNumber) {
            event.preventDefault();
            rememberSelection();
            insertCloze(event.altKey);
        }
    }

    async function toggleRecording() {
        if (recorder) {
            recorder.stop();
            return;
        }

        const formatChoice = pickRecordingFormat();

        if (!formatChoice) {
            setStatus("This browser cannot record audio.");
            return;
        }

        rememberSelection();

        let stream: MediaStream;

        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            setStatus("Microphone access was refused.");
            return;
        }

        const mediaRecorder = new MediaRecorder(stream, { mimeType: formatChoice.mimeType });
        const chunks: Blob[] = [];

        mediaRecorder.ondataavailable = (event) => chunks.push(event.data);
        mediaRecorder.onstop = () => {
            stream.getTracks().forEach((track) => track.stop());
            setRecorder(null);
            const blob = new Blob(chunks, { type: formatChoice.mimeType.split(";")[0] });

            if (blob.size > 0) {
                uploadAndInsert([{ data: blob, name: `rec-${timestamp()}.${formatChoice.extension}` }]).catch(console.error);
            }
        };
        mediaRecorder.start();
        setStatus(null);
        setRecordingSeconds(0);
        setRecorder({ startedAt: Date.now(), stop: () => mediaRecorder.stop() });
    }

    /* Toolbar buttons act on the field's selection, so pressing one must not move focus away. */
    const keepFocus = (event: { preventDefault: () => void }) => {
        rememberSelection();
        event.preventDefault();
    };

    return (
        <div className={`${styles.field} ${props.compact ? styles.compact : ""}`}>
            <div className={styles.header}>
                <span className={styles.label}>{props.label}</span>
                <div className={styles.toolbar}>
                    {!isHtmlMode && (
                        <>
                            <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => format("bold")} title="Bold (Ctrl+B)"><b>B</b></button>
                            <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => format("italic")} title="Italic (Ctrl+I)"><i>I</i></button>
                            <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => format("underline")} title="Underline (Ctrl+U)"><u>U</u></button>
                            <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => format("superscript")} title="Superscript">x²</button>
                            <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => format("subscript")} title="Subscript">x₂</button>
                            <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => format("removeFormat")} title="Clear formatting">T̸</button>
                            {props.getNextClozeNumber && (
                                <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={(event) => insertCloze(event.altKey)} title={props.clozeTitle ?? "Cloze deletion (Ctrl+Shift+C; with Alt, same number)"}>[…]</button>
                            )}
                        </>
                    )}
                    <button type="button" className={styles.tool} onMouseDown={keepFocus} onClick={() => fileInputRef.current?.click()} title="Attach a picture, audio or video">Attach</button>
                    <button
                        type="button"
                        className={`${styles.tool} ${recorder ? styles.recording : ""}`}
                        onMouseDown={keepFocus}
                        onClick={() => { toggleRecording().catch(console.error); }}
                        title={recorder ? "Stop recording" : "Record audio"}
                    >
                        {recorder ? `Stop ${recordingSeconds}s` : "Record"}
                    </button>
                    <button
                        type="button"
                        className={`${styles.tool} ${isHtmlMode ? styles.toolActive : ""}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            if (isHtmlMode && !display.isSafeForRichEditing) {
                                setStatus("This field contains script, so it can only be edited as HTML.");
                                return;
                            }

                            lastEmittedRef.current = null;
                            setIsHtmlMode(!isHtmlMode);
                        }}
                        title="Edit the HTML"
                    >
                        HTML
                    </button>
                </div>
            </div>

            {isHtmlMode ? (
                <textarea className={styles.source} value={value} onChange={(event) => onChange(event.target.value)} spellCheck={false} />
            ) : (
                <div
                    ref={editorRef}
                    className={styles.editable}
                    contentEditable
                    suppressContentEditableWarning
                    role="textbox"
                    aria-label={props.label}
                    aria-multiline="true"
                    data-placeholder={props.description}
                    onInput={emit}
                    onBlur={rememberSelection}
                    onKeyUp={rememberSelection}
                    onMouseUp={rememberSelection}
                    onKeyDown={handleKeyDown}
                    onPaste={handlePaste}
                    onDrop={handleDrop}
                />
            )}

            {status && <p className={styles.status}>{status}</p>}

            <input
                ref={fileInputRef}
                type="file"
                accept="image/*,audio/*,video/*"
                multiple
                hidden
                onChange={(event) => {
                    const files = [...(event.target.files ?? [])];

                    event.target.value = "";
                    uploadAndInsert(files.map((file) => ({ data: file, name: file.name }))).catch(console.error);
                }}
            />
        </div>
    );
}

