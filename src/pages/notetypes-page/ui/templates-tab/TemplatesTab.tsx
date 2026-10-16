import { useMemo, useState } from "react";
import CardPreview from "../../../../components/flashcard-editing/CardPreview";
import editingStyles from "../../../../components/flashcard-editing/FlashcardEditing.module.css";
import type { FlashcardNote } from "../../../../flashcards/structure/FlashcardNote";
import type { FlashcardNotetype } from "../../../../flashcards/structure/FlashcardNotetype";
import { getTemplateIdsToGenerate } from "../../../../flashcards/cycle/template/CardGeneration";
import { getClozeFieldNames } from "../../../../flashcards/cycle/template/TemplateParser";
import { buildExampleQuizValue, getQuizFieldRoles } from "../../../../flashcards/cycle/quiz/QuizFields";
import { VariantPicker } from "../../../../components/flashcard-editing/EngineInstructionsEditor";
import { useEngineRuntime } from "../../../../components/flashcard-editing/useEngineRuntime";
import type { EngineRuntime } from "../../../../flashcards/cycle/engine/EngineCardGeneration";
import {
    addTemplate,
    findUnknownFieldReferences,
    isProtectedTemplate,
    moveItem,
    nextAvailableName,
    removeTemplate,
    updateTemplate,
    validateTemplateName,
} from "../../../../flashcards/cycle/editing/NotetypeEditing";
import styles from "./TemplatesTab.module.css";

type TemplatesTabProps = {
    deckName: string;
    draft: FlashcardNotetype;
    onChange: (draft: FlashcardNotetype) => void;
    /* The first note of this type, if there is one, to preview with real content. */
    sampleNote: FlashcardNote | null;
};

type Section = "front" | "back" | "styling";

/* Example content for previewing a notetype with no notes: each field shows its own name, a
cloze field gets one deletion so the cloze card has something to hide, a quiz field gets a small
example list or blanks, and an engine notetype generates from the first enabled pattern. */
function buildPlaceholderNote(notetype: FlashcardNotetype, engine: EngineRuntime | null): FlashcardNote {
    const clozeFields = new Set(notetype.kind === "cloze" ? getClozeFieldNames(notetype.templates[0]?.questionFormat ?? "") : []);
    const quizRoles = getQuizFieldRoles(notetype);
    const fields: Record<string, string> = {};

    for (const field of notetype.fields) {
        const quizRole = quizRoles.get(field.id);

        fields[field.id] = quizRole
            ? buildExampleQuizValue(quizRole, field.name)
            : clozeFields.has(field.name) ? `{{c1::(${field.name})}}` : `(${field.name})`;
    }

    const firstPattern = engine?.structure.getPatterns().find((pattern) => pattern.getIsEnabled());
    const engineInstructions = notetype.kind === "engine" && firstPattern
        ? { generationProfileId: null, patternId: firstPattern.getId(), pinnedVariants: {} }
        : null;

    return { createdAt: new Date(0), engineInstructions, fields, id: "placeholder", modifiedAt: new Date(0), notetypeId: notetype.id, tags: [] };
}

/* Anki's Cards window: each card type's front and back template and the shared styling, edited
beside a live preview drawn by the review screen's own renderer. */
export default function TemplatesTab({ deckName, draft, onChange, sampleNote }: TemplatesTabProps) {
    const [selectedId, setSelectedId] = useState(draft.templates[0]?.id ?? "");
    const [section, setSection] = useState<Section>("front");
    const [previewSide, setPreviewSide] = useState<"question" | "answer">("question");
    const [useExample, setUseExample] = useState(sampleNote === null);
    const [renameText, setRenameText] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const isCloze = draft.kind === "cloze";
    const isEngine = draft.kind === "engine";
    const engine = useEngineRuntime(isEngine);
    const template = draft.templates.find((candidate) => candidate.id === selectedId) ?? draft.templates[0];
    const previewNote = useMemo(
        () => (useExample || !sampleNote ? buildPlaceholderNote(draft, engine.runtime) : { ...sampleNote, notetypeId: draft.id }),
        [useExample, sampleNote, draft, engine.runtime]
    );

    if (!template) {
        return <p className={editingStyles.error}>This note type has no card types.</p>;
    }

    const fieldNames = draft.fields.map((field) => field.name);
    const unknownFront = findUnknownFieldReferences(template.questionFormat, fieldNames);
    const unknownBack = findUnknownFieldReferences(template.answerFormat, fieldNames);
    const previewTemplateId = isCloze ? getTemplateIdsToGenerate(draft, previewNote)[0] ?? "c1" : template.id;
    const shownSide = section === "front" ? "question" : section === "back" ? "answer" : previewSide;

    function selectSection(next: Section) {
        setSection(next);

        if (next !== "styling") {
            setPreviewSide(next === "front" ? "question" : "answer");
        }
    }

    function add() {
        const next = addTemplate(draft, nextAvailableName(`Card ${draft.templates.length + 1}`, draft.templates.map((candidate) => candidate.name)));

        onChange(next);
        setSelectedId(next.templates[next.templates.length - 1].id);
    }

    function commitRename() {
        if (renameText === null) {
            return;
        }

        const problem = validateTemplateName(renameText, draft.templates.filter((candidate) => candidate.id !== template.id).map((candidate) => candidate.name));

        if (problem) {
            setError(problem);
            return;
        }

        onChange(updateTemplate(draft, template.id, { name: renameText.trim() }));
        setRenameText(null);
        setError(null);
    }

    const templateIndex = draft.templates.findIndex((candidate) => candidate.id === template.id);
    const isProtected = isProtectedTemplate(draft, template.id);

    return (
        <div className={editingStyles.stack}>
            <div className={editingStyles.row}>
                {isCloze ? (
                    <span className={editingStyles.hint}>A cloze note type has a single card type; each {"{{c1::…}}"} number in a note becomes its own card.</span>
                ) : renameText === null ? (
                    <>
                        <select className={editingStyles.select} value={template.id} onChange={(event) => { setSelectedId(event.target.value); setError(null); }}>
                            {draft.templates.map((candidate, index) => (
                                <option key={candidate.id} value={candidate.id}>{index + 1}: {candidate.name}</option>
                            ))}
                        </select>
                        <button type="button" className={editingStyles.smallButton} onClick={() => setRenameText(template.name)}>Rename</button>
                        <button type="button" className={editingStyles.smallButton} disabled={templateIndex === 0} onClick={() => onChange({ ...draft, templates: moveItem(draft.templates, templateIndex, -1) })} aria-label="Move earlier">↑</button>
                        <button type="button" className={editingStyles.smallButton} disabled={templateIndex === draft.templates.length - 1} onClick={() => onChange({ ...draft, templates: moveItem(draft.templates, templateIndex, 1) })} aria-label="Move later">↓</button>
                        <div className={editingStyles.spacer} />
                        <button type="button" className={editingStyles.smallButton} onClick={add}>Add Card Type</button>
                        <button
                            type="button"
                            className={editingStyles.smallButton}
                            disabled={isProtected || draft.templates.length === 1}
                            title={isProtected ? "This built-in card type is used by the app and cannot be removed" : "Removes this card type and, when saved, its cards"}
                            onClick={() => {
                                onChange(removeTemplate(draft, template.id));
                                setSelectedId(draft.templates.find((candidate) => candidate.id !== template.id)?.id ?? "");
                            }}
                        >
                            Remove
                        </button>
                    </>
                ) : (
                    <>
                        <input
                            className={`${editingStyles.input} ${styles.renameInput}`}
                            autoFocus
                            value={renameText}
                            onChange={(event) => setRenameText(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    commitRename();
                                } else if (event.key === "Escape") {
                                    event.stopPropagation();
                                    setRenameText(null);
                                }
                            }}
                        />
                        <button type="button" className={editingStyles.primaryButton} onClick={commitRename}>Rename</button>
                        <button type="button" className={editingStyles.button} onClick={() => { setRenameText(null); setError(null); }}>Cancel</button>
                    </>
                )}
            </div>
            {error && <p className={editingStyles.error}>{error}</p>}

            {isEngine && (
                <div className={editingStyles.stack}>
                    <span className={editingStyles.label}>Variations this card type holds fixed</span>
                    {engine.runtime ? (
                        <VariantPicker
                            groups={engine.runtime.structure.getVariantGroups()}
                            selection={template.engineVariants ?? {}}
                            onChange={(selection) => onChange(updateTemplate(draft, template.id, { engineVariants: Object.keys(selection).length > 0 ? selection : null }))}
                        />
                    ) : (
                        <p className={editingStyles.hint}>{engine.error ?? "Loading the sentence engine…"}</p>
                    )}
                    <p className={editingStyles.hint}>
                        Each card type is its own card with its own schedule, so a "Past" card type with tense fixed to past is reviewed separately from a "Present" one. These apply on top of each note's own fixed variations; a pattern that does not vary by a group (one with its tense built in, say) ignores it.
                    </p>
                </div>
            )}

            <div className={styles.layout}>
                <div className={editingStyles.stack}>
                    <div className={editingStyles.tabs}>
                        <button type="button" className={section === "front" ? editingStyles.activeTab : editingStyles.tab} onClick={() => selectSection("front")}>Front Template</button>
                        <button type="button" className={section === "back" ? editingStyles.activeTab : editingStyles.tab} onClick={() => selectSection("back")}>Back Template</button>
                        <button type="button" className={section === "styling" ? editingStyles.activeTab : editingStyles.tab} onClick={() => selectSection("styling")}>Styling</button>
                    </div>

                    {section === "front" && (
                        <textarea
                            className={`${editingStyles.textarea} ${styles.code}`}
                            spellCheck={false}
                            value={template.questionFormat}
                            onChange={(event) => onChange(updateTemplate(draft, template.id, { questionFormat: event.target.value }))}
                        />
                    )}
                    {section === "back" && (
                        <textarea
                            className={`${editingStyles.textarea} ${styles.code}`}
                            spellCheck={false}
                            value={template.answerFormat}
                            onChange={(event) => onChange(updateTemplate(draft, template.id, { answerFormat: event.target.value }))}
                        />
                    )}
                    {section === "styling" && (
                        <textarea
                            className={`${editingStyles.textarea} ${styles.code}`}
                            spellCheck={false}
                            value={draft.css}
                            onChange={(event) => onChange({ ...draft, css: event.target.value })}
                        />
                    )}

                    {section === "front" && unknownFront.length > 0 && (
                        <p className={editingStyles.warning}>Unknown field{unknownFront.length === 1 ? "" : "s"}: {unknownFront.join(", ")}</p>
                    )}
                    {section === "back" && unknownBack.length > 0 && (
                        <p className={editingStyles.warning}>Unknown field{unknownBack.length === 1 ? "" : "s"}: {unknownBack.join(", ")}</p>
                    )}
                    <p className={editingStyles.hint}>
                        Fields: {fieldNames.map((name) => `{{${name}}}`).join(" ")} · Special: {"{{FrontSide}} {{Tags}} {{Deck}} {{Card}}"} · Filters: {"{{type:Field}} {{hint:Field}} {{text:Field}}"}{isCloze ? " {{cloze:Field}}" : ""}
                    </p>
                </div>

                <div className={editingStyles.stack}>
                    <div className={editingStyles.row}>
                        <span className={editingStyles.label}>Preview · {shownSide === "question" ? "Front" : "Back"}</span>
                        <div className={editingStyles.spacer} />
                        {section === "styling" && (
                            <button type="button" className={editingStyles.smallButton} onClick={() => setPreviewSide(previewSide === "question" ? "answer" : "question")}>
                                {previewSide === "question" ? "Show Back" : "Show Front"}
                            </button>
                        )}
                        {sampleNote && (
                            <label className={styles.exampleToggle}>
                                <input type="checkbox" checked={useExample} onChange={(event) => setUseExample(event.target.checked)} /> Example text
                            </label>
                        )}
                    </div>
                    <CardPreview deckName={deckName} note={previewNote} notetype={draft} side={shownSide} templateId={previewTemplateId} />
                </div>
            </div>
        </div>
    );
}
