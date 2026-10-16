import { useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { auth } from "../../lib/firebase";
import { saveFlashcardChanges } from "../../services/flashcardService";
import type { FlashcardCollection } from "../../services/flashcardService";
import { getMediaUrls } from "../../services/mediaService";
import { extractMediaReferences } from "../../flashcards/anki/AnkiMediaReferences";
import { DECK_SEPARATOR } from "../../flashcards/cycle/queue/DeckTree";
import { getTemplateIdsToGenerate } from "../../flashcards/cycle/template/CardGeneration";
import {
    buildEditedNote,
    findDuplicateNotes,
    getNextClozeNumber,
    hasClozeDeletion,
    parseTags,
    planNoteSave,
} from "../../flashcards/cycle/editing/NoteEditing";
import { planCreateDeck } from "../../flashcards/cycle/editing/DeckEditing";
import { getQuizFieldRoles, validateQuizValues } from "../../flashcards/cycle/quiz/QuizFields";
import { DEFAULT_DECK_ID } from "../../flashcards/defaults/BuiltInFlashcardDefaults";
import type { FlashcardDeck } from "../../flashcards/structure/FlashcardDeck";
import type { FlashcardNote } from "../../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../../flashcards/structure/FlashcardNotetype";
import BlankNotesEditor from "./BlankNotesEditor";
import EngineInstructionsEditor from "./EngineInstructionsEditor";
import { useEngineRuntime } from "./useEngineRuntime";
import { isGeneratedEngineField } from "../../flashcards/cycle/engine/EngineCardGeneration";
import type { EngineCardInstructions } from "../../flashcards/structure/FlashcardNote";
import CardPreview from "./CardPreview";
import ChoiceListEditor from "./ChoiceListEditor";
import FieldEditor from "./FieldEditor";
import { toStoredHtml, uploadFieldMedia } from "./fieldMedia";
import styles from "./FlashcardEditing.module.css";
import editorStyles from "./NoteEditor.module.css";

type NoteEditorProps = {
    collection: FlashcardCollection;
    /* The note to edit, or null to add new notes. */
    note: FlashcardNote | null;
    /* Called after anything was saved, so the page can pick up the session copy. */
    onCollectionChanged: () => void;
    onDirtyChange?: (isDirty: boolean) => void;
    onSaved?: (note: FlashcardNote) => void;
};

const LAST_ADD_CHOICE_KEY = "learnkr.addNote.last";

function readLastAddChoice(): { deckId?: string; notetypeId?: string } {
    try {
        return JSON.parse(window.localStorage.getItem(LAST_ADD_CHOICE_KEY) ?? "{}") as { deckId?: string; notetypeId?: string };
    } catch {
        return {};
    }
}

function valuesOf(note: FlashcardNote | null, notetype: FlashcardNotetype | undefined): Record<string, string> {
    const values: Record<string, string> = {};

    for (const field of notetype?.fields ?? []) {
        values[field.id] = note?.fields[field.id] ?? "";
    }

    return values;
}

/* Anki's Add window and the browser's editor in one: fields, tags, and — when adding — the note
type and deck. Adding keeps the type, deck and tags for the next note, as Anki does; Ctrl+Enter
saves. Mount it with a key per note so switching notes starts clean. */
export default function NoteEditor({ collection, note, onCollectionChanged, onDirtyChange, onSaved }: NoteEditorProps) {
    const isAdding = note === null;
    const sortedDecks = useMemo(() => [...collection.decks].sort((a, b) => a.name.localeCompare(b.name)), [collection.decks]);
    const [notetypeId, setNotetypeId] = useState(() => {
        const last = readLastAddChoice().notetypeId;

        return note?.notetypeId ?? (collection.notetypes.some((candidate) => candidate.id === last) ? last! : "basic");
    });
    const [deckId, setDeckId] = useState(() => {
        const last = readLastAddChoice().deckId;

        return collection.decks.some((deck) => deck.id === last) ? last! : DEFAULT_DECK_ID;
    });
    const notetype = collection.notetypes.find((candidate) => candidate.id === notetypeId) ?? collection.notetypes[0];
    const initialValues = useMemo(() => valuesOf(note, notetype), [note, notetype]);
    const initialTags = note?.tags.join(" ") ?? "";
    const [values, setValues] = useState(initialValues);
    const [tagsText, setTagsText] = useState(initialTags);
    const [urlsByName, setUrlsByName] = useState<Map<string, string> | null>(isAdding ? new Map() : null);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    /* Bumped after each add, so the fields remount empty with the cursor in the first one. */
    const [addCount, setAddCount] = useState(0);
    const [newDeckName, setNewDeckName] = useState<string | null>(null);
    const [preview, setPreview] = useState<{ side: "question" | "answer"; templateId: string | null } | null>(null);
    /* Engine notes store a pattern and fixed variations instead of the generated fields. */
    const isEngine = notetype?.kind === "engine";
    const engine = useEngineRuntime(isEngine);
    const [engineInstructions, setEngineInstructions] = useState<EngineCardInstructions | null>(note?.engineInstructions ?? null);

    const isDirty = tagsText !== initialTags
        || Object.keys(values).some((id) => (values[id] ?? "") !== (initialValues[id] ?? ""))
        || (isEngine && JSON.stringify(engineInstructions) !== JSON.stringify(note?.engineInstructions ?? null));

    useEffect(() => {
        onDirtyChange?.(isDirty);
    }, [isDirty, onDirtyChange]);

    /* Media URLs are fetched before the fields are shown, so pictures appear at once instead of
    flashing in and reloading the editor. */
    useEffect(() => {
        const user = auth.currentUser;

        if (isAdding || !user) {
            return undefined;
        }

        let isActive = true;
        const names = [...new Set(Object.values(note.fields).flatMap((value) => extractMediaReferences(value)))];

        getMediaUrls(user.uid, names)
            .catch(() => new Map<string, string>())
            .then((urls) => {
                if (isActive) {
                    setUrlsByName(urls);
                }
            });

        return () => {
            isActive = false;
        };
    }, [isAdding, note]);

    const duplicates = useMemo(
        () => (notetype ? findDuplicateNotes(collection.notes, notetype, values, note?.id ?? null) : []),
        [collection.notes, notetype, values, note]
    );
    /* Choice lists and blanks get their own editors; which fields they are is read from the templates. */
    const quizRoles = useMemo(() => (notetype ? getQuizFieldRoles(notetype) : new Map()), [notetype]);

    if (!notetype) {
        return <p className={styles.error}>There are no note types.</p>;
    }

    const draftNote: FlashcardNote = {
        ...(note ?? { createdAt: new Date(0), engineInstructions: null, id: "preview", modifiedAt: new Date(0), tags: [] }),
        engineInstructions: isEngine ? engineInstructions : note?.engineInstructions ?? null,
        fields: values,
        notetypeId: notetype.id,
        tags: parseTags(tagsText),
    } as FlashcardNote;
    const isCloze = notetype.kind === "cloze";
    const noteCards = note ? collection.cards.filter((card) => card.noteId === note.id) : [];
    const noteDeckNames = [...new Set(noteCards.map((card) => collection.decks.find((deck) => deck.id === card.deckId)?.name ?? "?"))];

    /* Switching type while adding carries the text across by position, as Anki does. */
    function changeNotetype(nextId: string) {
        const next = collection.notetypes.find((candidate) => candidate.id === nextId);

        if (!next) {
            return;
        }

        const carried: Record<string, string> = {};

        next.fields.forEach((field, index) => {
            const previous = notetype.fields[index];

            carried[field.id] = previous ? values[previous.id] ?? "" : "";
        });

        setNotetypeId(nextId);
        setValues(carried);
        setPreview(null);
    }

    async function upload(file: File | Blob, name: string) {
        const user = auth.currentUser;

        if (!user) {
            return null;
        }

        try {
            const stored = await uploadFieldMedia(user.uid, file, name);

            if (stored.url) {
                setUrlsByName((current) => new Map(current ?? []).set(stored.name, stored.url!));
            }

            return stored;
        } catch (uploadError) {
            console.error("Media upload failed:", uploadError);

            return null;
        }
    }

    async function save() {
        const user = auth.currentUser;

        if (!user || isSaving) {
            return;
        }

        setError(null);
        setMessage(null);

        if (!isAdding && !isDirty) {
            return;
        }

        if (isCloze && !hasClozeDeletion(values)) {
            setError("A cloze note needs at least one deletion, like {{c1::word}}. Select text and press Ctrl+Shift+C.");
            return;
        }

        if (isEngine && !engineInstructions?.patternId) {
            setError("Choose a pattern for the sentence engine to generate from.");
            return;
        }

        const quizProblems = validateQuizValues(notetype, values);

        if (quizProblems.length > 0) {
            setError(quizProblems.join(" "));
            return;
        }

        /* A last check that no display URL is saved in place of a filename; untouched fields are
        written back exactly as they were. */
        const storedValues = Object.fromEntries(
            Object.entries(values).map(([id, value]) => [id, value === initialValues[id] ? value : toStoredHtml(value, urlsByName ?? new Map())])
        );
        const now = new Date();
        const edited = buildEditedNote({
            existing: note,
            notetype,
            now,
            tags: parseTags(tagsText),
            takenNoteIds: collection.notes.map((candidate) => candidate.id),
            values: storedValues,
        });
        const saved: FlashcardNote = isEngine ? { ...edited, engineInstructions } : edited;
        const plan = planNoteSave({ cards: collection.cards, deckId, note: saved, notetype, now });

        if (plan.wouldHaveNoCards) {
            setError("This note would not make any cards: the front of every card type is empty. Fill in the first field.");
            return;
        }

        setIsSaving(true);

        try {
            await saveFlashcardChanges(user.uid, { cards: plan.newCards, notes: [saved] });

            if (isAdding) {
                try {
                    window.localStorage.setItem(LAST_ADD_CHOICE_KEY, JSON.stringify({ deckId, notetypeId }));
                } catch {
                    /* Remembering the choice is a convenience only. */
                }

                setValues(valuesOf(null, notetype));
                setAddCount((count) => count + 1);
                setMessage(`Added (${plan.newCards.length} card${plan.newCards.length === 1 ? "" : "s"}).`);
            } else {
                setMessage(plan.newCards.length > 0 ? `Saved. ${plan.newCards.length} new card${plan.newCards.length === 1 ? "" : "s"}.` : "Saved.");
            }

            onCollectionChanged();
            onSaved?.(saved);
        } catch (saveError) {
            console.error("Failed to save note:", saveError);
            setError("The note could not be saved. Check your connection and try again.");
        } finally {
            setIsSaving(false);
        }
    }

    async function createDeck() {
        const user = auth.currentUser;
        const name = (newDeckName ?? "").split(DECK_SEPARATOR).map((part) => part.trim()).filter(Boolean).join(DECK_SEPARATOR);

        if (!user || name === "") {
            return;
        }

        const existing = collection.decks.find((deck) => deck.name.toLowerCase() === name.toLowerCase());

        if (existing) {
            setDeckId(existing.id);
            setNewDeckName(null);
            return;
        }

        const plan = planCreateDeck(name, collection.decks, new Date());

        if (plan.error !== null) {
            setError(plan.error);
            return;
        }

        try {
            await saveFlashcardChanges(user.uid, { decks: plan.decks });
            setDeckId(plan.focusDeckId);
            setNewDeckName(null);
            onCollectionChanged();
        } catch (deckError) {
            console.error("Failed to create deck:", deckError);
            setError("The deck could not be created.");
        }
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            save().catch(console.error);
        }
    }

    const previewTemplateIds = preview ? getTemplateIdsToGenerate(notetype, draftNote) : [];
    const previewTemplateId = preview && previewTemplateIds.includes(preview.templateId ?? "") ? preview.templateId! : previewTemplateIds[0] ?? null;
    const templateLabel = (templateId: string) =>
        isCloze ? `Cloze ${templateId.slice(1)}` : notetype.templates.find((template) => template.id === templateId)?.name ?? templateId;

    return (
        <div className={styles.stack} onKeyDown={handleKeyDown}>
            {isAdding ? (
                <div className={editorStyles.choosers}>
                    <label className={editorStyles.chooser}>
                        <span className={styles.label}>Type</span>
                        <select className={styles.select} value={notetype.id} onChange={(event) => changeNotetype(event.target.value)}>
                            {[...collection.notetypes].sort((a, b) => a.name.localeCompare(b.name)).map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>{candidate.name}</option>
                            ))}
                        </select>
                    </label>
                    <label className={editorStyles.chooser}>
                        <span className={styles.label}>Deck</span>
                        {newDeckName === null ? (
                            <div className={styles.row}>
                                <select className={`${styles.select} ${editorStyles.grow}`} value={deckId} onChange={(event) => setDeckId(event.target.value)}>
                                    {sortedDecks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
                                </select>
                                <button type="button" className={styles.button} onClick={() => setNewDeckName("")}>New…</button>
                            </div>
                        ) : (
                            <div className={styles.row}>
                                <input
                                    className={`${styles.input} ${editorStyles.grow}`}
                                    autoFocus
                                    placeholder="Deck name (use :: for a subdeck)"
                                    value={newDeckName}
                                    onChange={(event) => setNewDeckName(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                            event.preventDefault();
                                            createDeck().catch(console.error);
                                        } else if (event.key === "Escape") {
                                            event.stopPropagation();
                                            setNewDeckName(null);
                                        }
                                    }}
                                />
                                <button type="button" className={styles.primaryButton} onClick={() => { createDeck().catch(console.error); }}>Create</button>
                                <button type="button" className={styles.button} onClick={() => setNewDeckName(null)}>Cancel</button>
                            </div>
                        )}
                    </label>
                </div>
            ) : (
                <p className={styles.hint}>
                    {notetype.name} · {noteCards.length} card{noteCards.length === 1 ? "" : "s"}
                    {noteDeckNames.length > 0 && ` in ${noteDeckNames.join(", ")}`}
                </p>
            )}

            {urlsByName === null ? (
                <p className={styles.hint}>Loading…</p>
            ) : (
                <div key={addCount} className={styles.stack}>
                    {isEngine && (
                        <EngineInstructionsEditor error={engine.error} instructions={engineInstructions} onChange={(next) => { setEngineInstructions(next); setError(null); }} runtime={engine.runtime} />
                    )}
                    {notetype.fields.filter((field) => !isGeneratedEngineField(notetype, field.id)).map((field, index) => {
                        const key = `${notetype.id}:${field.id}`;
                        const role = quizRoles.get(field.id);
                        const onChange = (value: string) => setValues((current) => ({ ...current, [field.id]: value }));

                        if (role?.kind === "choices") {
                            return (
                                <ChoiceListEditor
                                    key={key}
                                    autoFocus={isAdding && index === 0}
                                    description={field.description}
                                    isSingleAnswer={role.isSingleAnswer}
                                    itemLabel={role.label}
                                    label={field.name}
                                    onChange={onChange}
                                    onUpload={upload}
                                    urlsByName={urlsByName}
                                    value={values[field.id] ?? ""}
                                />
                            );
                        }

                        if (role?.kind === "blank-notes") {
                            return (
                                <BlankNotesEditor
                                    key={key}
                                    blanksText={role.blanksFieldId ? values[role.blanksFieldId] ?? "" : null}
                                    label={field.name}
                                    onChange={onChange}
                                    onUpload={upload}
                                    urlsByName={urlsByName}
                                    value={values[field.id] ?? ""}
                                />
                            );
                        }

                        const isBlanks = role?.kind === "blanks";

                        return (
                            <FieldEditor
                                key={key}
                                autoFocus={isAdding && index === 0}
                                clozeTitle={isBlanks ? "Make the selection a blank (Ctrl+Shift+C; with Alt, same number as the last blank)" : undefined}
                                description={field.description}
                                getNextClozeNumber={isCloze || isBlanks ? () => getNextClozeNumber(values) : null}
                                label={field.name}
                                onChange={onChange}
                                onUpload={upload}
                                urlsByName={urlsByName}
                                value={values[field.id] ?? ""}
                            />
                        );
                    })}
                </div>
            )}

            <label className={editorStyles.chooser}>
                <span className={styles.label}>Tags</span>
                <input className={styles.input} value={tagsText} placeholder="Separated by spaces" onChange={(event) => setTagsText(event.target.value)} />
            </label>

            {duplicates.length > 0 && (
                <p className={styles.warning}>
                    {duplicates.length === 1 ? "Another note" : `${duplicates.length} other notes`} of this type already {duplicates.length === 1 ? "has" : "have"} this {notetype.fields[0]?.name ?? "first field"}.
                </p>
            )}
            {error && <p className={styles.error}>{error}</p>}
            {message && <p className={styles.success}>{message}</p>}

            <div className={styles.row}>
                <button type="button" className={styles.button} onClick={() => setPreview(preview ? null : { side: "question", templateId: null })}>
                    {preview ? "Hide Preview" : "Preview"}
                </button>
                <div className={styles.spacer} />
                <button
                    type="button"
                    className={styles.primaryButton}
                    disabled={isSaving || (!isAdding && !isDirty)}
                    onClick={() => { save().catch(console.error); }}
                    title="Ctrl+Enter"
                >
                    {isSaving ? "Saving…" : isAdding ? "Add" : "Save"}
                </button>
            </div>

            {preview && (
                <div className={styles.stack}>
                    {previewTemplateId === null ? (
                        <p className={styles.hint}>With these fields the note makes no cards yet.</p>
                    ) : (
                        <>
                            <div className={styles.row}>
                                {previewTemplateIds.map((templateId) => (
                                    <button
                                        key={templateId}
                                        type="button"
                                        className={templateId === previewTemplateId ? styles.primaryButton : styles.button}
                                        onClick={() => setPreview({ ...preview, templateId })}
                                    >
                                        {templateLabel(templateId)}
                                    </button>
                                ))}
                                <div className={styles.spacer} />
                                <button type="button" className={styles.button} onClick={() => setPreview({ ...preview, side: preview.side === "question" ? "answer" : "question" })}>
                                    {preview.side === "question" ? "Show Back" : "Show Front"}
                                </button>
                            </div>
                            <CardPreview
                                deckName={collection.decks.find((deck) => deck.id === (noteCards[0]?.deckId ?? deckId))?.name ?? ""}
                                note={draftNote}
                                notetype={notetype}
                                side={preview.side}
                                templateId={previewTemplateId}
                            />
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
