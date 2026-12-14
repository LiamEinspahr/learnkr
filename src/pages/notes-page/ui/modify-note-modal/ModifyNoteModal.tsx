import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import type { Note } from "../../../../types/notes/Note";
import type { NoteType } from "../../../../types/notes/NoteType";
import type { CompareEntry } from "../../../../types/notes/CompareNote";
import type { CounterNote } from "../../../../types/notes/CounterNote";
import type { SoundShapeNote } from "../../../../types/notes/SoundShapeNote";
import {
  NOTE_TYPES,
  NUMBER_SYSTEM_LABELS,
  SOUND_SHAPE_KIND_LABELS,
  createEmptyCompareEntries,
  formatNoteType,
  getMeaningLabel,
  getMeaningPlaceholder,
  getPrimaryFieldLabel,
  getPrimaryFieldPlaceholder,
  usesRegisterFields,
} from "../../data/noteTypes";
import CompareEntriesEditor from "../compare-entries-editor/CompareEntriesEditor";
import styles from "../add-note-modal/AddNoteModal.module.css";

type ModifyNoteModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (note: Note) => void;
  noteToEdit: Note | null;
};

type Medium = "written" | "spoken" | "both";

type ModifyNoteFormState = {
  type: NoteType;
  primaryText: string;
  meaning: string;
  medium: Medium;
  honorificLevels: string[];
  tagsText: string;
  examplesText: string;
  usagesText: string;
  notesText: string;
  expandedPartsText: string;
  usage: string;
  englishEquivalent: string;
  region: string;
  honorificForm: string;
  humbleForm: string;
  numberSystem: CounterNote["numberSystem"];
  soundShapeKind: SoundShapeNote["kind"];
  compareEntries: CompareEntry[];
  keyDifference: string;
};

const honorificOptions = ["casual", "polite", "formal"];

function splitLines(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitTags(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const EXTRA_FIELD_DEFAULTS: Pick<
  ModifyNoteFormState,
  | "honorificForm"
  | "humbleForm"
  | "numberSystem"
  | "soundShapeKind"
  | "compareEntries"
  | "keyDifference"
> = {
  honorificForm: "",
  humbleForm: "",
  numberSystem: "native",
  soundShapeKind: "sound",
  compareEntries: createEmptyCompareEntries(),
  keyDifference: "",
};

function buildInitialState(note: Note): ModifyNoteFormState {
  switch (note.type) {
    case "abbreviation":
      return {
        type: note.type,
        primaryText: note.text,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.example,
        usagesText: "",
        notesText: "",
        expandedPartsText: note.expandedParts.join("\n"),
        usage: "",
        englishEquivalent: "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "conjugation":
      return {
        type: note.type,
        primaryText: note.text,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: "",
        notesText: note.nuances.join("\n"),
        expandedPartsText: "",
        usage: note.usage,
        englishEquivalent: "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "hanja":
      return {
        type: note.type,
        primaryText: note.character,
        meaning: note.meaning,
        medium: "both",
        honorificLevels: [],
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: "",
        notesText: "",
        expandedPartsText: "",
        usage: note.koreanReading,
        englishEquivalent: "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "idiom":
      return {
        type: note.type,
        primaryText: note.text,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: "",
        notesText: note.notes.join("\n"),
        expandedPartsText: "",
        usage: note.usage,
        englishEquivalent: note.englishEquivalent ?? "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "particle":
      return {
        type: note.type,
        primaryText: note.particle,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: note.usages.join("\n"),
        notesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "vernacular":
      return {
        type: note.type,
        primaryText: note.text,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: "",
        notesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: note.region ?? "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "syntax":
      return {
        type: note.type,
        primaryText: note.structure,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: note.usages.join("\n"),
        notesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "sentenceFrame":
      return {
        type: note.type,
        primaryText: note.frame,
        meaning: note.meaning,
        medium: note.medium,
        honorificLevels: note.honorificLevels,
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        usagesText: note.usages.join("\n"),
        notesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
        ...EXTRA_FIELD_DEFAULTS,
      };

    case "confusable":
      return {
        ...EXTRA_FIELD_DEFAULTS,
        type: note.type,
        primaryText: note.words.join(", "),
        meaning: note.meaning,
        medium: "both",
        honorificLevels: [],
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        notesText: note.differences.join("\n"),
        usagesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
      };

    case "honorificVocab":
      return {
        ...EXTRA_FIELD_DEFAULTS,
        honorificForm: note.honorific,
        humbleForm: note.humble,
        type: note.type,
        primaryText: note.plain,
        meaning: note.meaning,
        medium: "both",
        honorificLevels: [],
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        notesText: note.notes.join("\n"),
        usagesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
      };

    case "counter":
      return {
        ...EXTRA_FIELD_DEFAULTS,
        numberSystem: note.numberSystem,
        type: note.type,
        primaryText: note.counter,
        meaning: note.meaning,
        medium: "both",
        honorificLevels: [],
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        notesText: note.notes.join("\n"),
        usagesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
      };

    case "soundShape":
      return {
        ...EXTRA_FIELD_DEFAULTS,
        soundShapeKind: note.kind,
        type: note.type,
        primaryText: note.text,
        meaning: note.meaning,
        medium: "both",
        honorificLevels: [],
        tagsText: (note.tags ?? []).join(", "),
        examplesText: note.examples.join("\n"),
        notesText: note.relatedForms.join("\n"),
        usagesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
      };

    case "compare":
      return {
        ...EXTRA_FIELD_DEFAULTS,
        compareEntries: note.entries.map((entry) => ({ ...entry })),
        keyDifference: note.keyDifference,
        type: note.type,
        primaryText: "",
        meaning: note.meaning,
        medium: "both",
        honorificLevels: [],
        tagsText: (note.tags ?? []).join(", "),
        examplesText: "",
        notesText: "",
        usagesText: "",
        expandedPartsText: "",
        usage: "",
        englishEquivalent: "",
        region: "",
      };
  }
}

export default function ModifyNoteModal({
  isOpen,
  onClose,
  onSubmit,
  noteToEdit,
}: ModifyNoteModalProps) {
  const [form, setForm] = useState<ModifyNoteFormState | null>(null);

  useEffect(() => {
    if (noteToEdit) {
      setForm(buildInitialState(noteToEdit));
    } else {
      setForm(null);
    }
  }, [noteToEdit]);

  if (!noteToEdit || !form) {
    return null;
  }

  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = event.target;

    setForm((prev) =>
      prev
        ? {
            ...prev,
            [name]: value,
          }
        : prev
    );
  }

  function handleHonorificToggle(level: string) {
    setForm((prev) => {
      if (!prev) return prev;

      const exists = prev.honorificLevels.includes(level);

      return {
        ...prev,
        honorificLevels: exists
          ? prev.honorificLevels.filter((item) => item !== level)
          : [...prev.honorificLevels, level],
      };
    });
  }

  function buildUpdatedNote(): Note {
    if (!form || !noteToEdit) {
      throw new Error("Cannot update note without form data.");
    }

    const tags = splitTags(form.tagsText);
    const examples = splitLines(form.examplesText);
    const usages = splitLines(form.usagesText);
    const notes = splitLines(form.notesText);
    const expandedParts = splitLines(form.expandedPartsText);

    switch (form.type) {
      case "abbreviation":
        return {
          id: noteToEdit.id,
          type: "abbreviation",
          text: form.primaryText.trim(),
          expandedParts,
          meaning: form.meaning.trim(),
          medium: form.medium,
          honorificLevels: form.honorificLevels,
          example: examples[0] ?? "",
          tags,
          lastModified: new Date(),
        };

      case "conjugation":
        return {
          id: noteToEdit.id,
          type: "conjugation",
          text: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          medium: form.medium,
          honorificLevels: form.honorificLevels,
          examples,
          nuances: notes,
          usage: form.usage.trim(),
          tags,
          lastModified: new Date(),
        };

      case "hanja":
        return {
          id: noteToEdit.id,
          type: "hanja",
          character: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          koreanReading: form.usage.trim(),
          examples,
          tags,
          lastModified: new Date(),
        };

      case "idiom":
        return {
          id: noteToEdit.id,
          type: "idiom",
          text: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          medium: form.medium,
          honorificLevels: form.honorificLevels,
          examples,
          englishEquivalent: form.englishEquivalent.trim() || undefined,
          notes,
          usage: form.usage.trim(),
          tags,
          lastModified: new Date(),
        };

      case "particle":
        return {
          id: noteToEdit.id,
          type: "particle",
          particle: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          usages,
          medium: form.medium,
          examples,
          honorificLevels: form.honorificLevels,
          tags,
          lastModified: new Date(),
        };

      case "vernacular":
        return {
          id: noteToEdit.id,
          type: "vernacular",
          text: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          medium: form.medium,
          honorificLevels: form.honorificLevels,
          region: form.region.trim() || undefined,
          examples,
          tags,
          lastModified: new Date(),
        };

      case "syntax":
        return {
          id: noteToEdit.id,
          type: "syntax",
          structure: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          medium: form.medium,
          honorificLevels: form.honorificLevels,
          usages,
          examples,
          tags,
          lastModified: new Date(),
        };

      case "sentenceFrame":
        return {
          id: noteToEdit.id,
          type: "sentenceFrame",
          frame: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          medium: form.medium,
          honorificLevels: form.honorificLevels,
          usages,
          examples,
          tags,
          lastModified: new Date(),
        };

      case "confusable":
        return {
          id: noteToEdit.id,
          type: "confusable",
          words: splitTags(form.primaryText),
          meaning: form.meaning.trim(),
          differences: notes,
          examples,
          tags,
          lastModified: new Date(),
        };

      case "honorificVocab":
        return {
          id: noteToEdit.id,
          type: "honorificVocab",
          plain: form.primaryText.trim(),
          honorific: form.honorificForm.trim(),
          humble: form.humbleForm.trim(),
          meaning: form.meaning.trim(),
          examples,
          notes,
          tags,
          lastModified: new Date(),
        };

      case "counter":
        return {
          id: noteToEdit.id,
          type: "counter",
          counter: form.primaryText.trim(),
          meaning: form.meaning.trim(),
          numberSystem: form.numberSystem,
          examples,
          notes,
          tags,
          lastModified: new Date(),
        };

      case "soundShape":
        return {
          id: noteToEdit.id,
          type: "soundShape",
          text: form.primaryText.trim(),
          kind: form.soundShapeKind,
          meaning: form.meaning.trim(),
          examples,
          relatedForms: notes,
          tags,
          lastModified: new Date(),
        };

      case "compare":
        return {
          id: noteToEdit.id,
          type: "compare",
          meaning: form.meaning.trim(),
          entries: form.compareEntries
            .map((entry) => ({
              word: entry.word.trim(),
              meaning: entry.meaning.trim(),
              nuance: entry.nuance.trim(),
              example: entry.example.trim(),
            }))
            .filter((entry) => entry.word !== ""),
          keyDifference: form.keyDifference.trim(),
          tags,
          lastModified: new Date(),
        };
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(buildUpdatedNote());
  }

  const footer = (
    <>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onClose}
      >
        Cancel
      </button>

      <button
        type="submit"
        form="modify-note-form"
        className={styles.primaryButton}
      >
        Save Changes
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Modify Note"
      footer={footer}
    >
      <form id="modify-note-form" className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.twoColumnRow}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="type">
              Note Type
            </label>
            <select
              id="type"
              name="type"
              className={styles.input}
              value={form.type}
              onChange={handleChange}
            >
              {NOTE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {formatNoteType(type)}
                </option>
              ))}
            </select>
          </div>

          {usesRegisterFields(form.type) && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="medium">
                Medium
              </label>
              <select
                id="medium"
                name="medium"
                className={styles.input}
                value={form.medium}
                onChange={handleChange}
              >
                <option value="written">Written</option>
                <option value="spoken">Spoken</option>
                <option value="both">Both</option>
              </select>
            </div>
          )}

          {form.type === "counter" && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="numberSystem">
                Number System
              </label>
              <select
                id="numberSystem"
                name="numberSystem"
                className={styles.input}
                value={form.numberSystem}
                onChange={handleChange}
              >
                {Object.entries(NUMBER_SYSTEM_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {form.type === "soundShape" && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="soundShapeKind">
                Type
              </label>
              <select
                id="soundShapeKind"
                name="soundShapeKind"
                className={styles.input}
                value={form.soundShapeKind}
                onChange={handleChange}
              >
                {Object.entries(SOUND_SHAPE_KIND_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {form.type !== "compare" && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="primaryText">
              {getPrimaryFieldLabel(form.type)}
            </label>
            <input
              id="primaryText"
              name="primaryText"
              className={styles.input}
              value={form.primaryText}
              onChange={handleChange}
              placeholder={getPrimaryFieldPlaceholder(form.type)}
              required
            />
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="meaning">
            {getMeaningLabel(form.type)}
          </label>
          <input
            id="meaning"
            name="meaning"
            className={styles.input}
            value={form.meaning}
            onChange={handleChange}
            placeholder={getMeaningPlaceholder(form.type)}
            required
          />
        </div>

        {usesRegisterFields(form.type) && (
          <div className={styles.field}>
            <span className={styles.label}>Honorific Levels</span>
            <div className={styles.checkboxGroup}>
              {honorificOptions.map((level) => (
                <label key={level} className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={form.honorificLevels.includes(level)}
                    onChange={() => handleHonorificToggle(level)}
                  />
                  <span>{level}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {form.type === "compare" && (
          <>
            <CompareEntriesEditor
              entries={form.compareEntries}
              onChange={(compareEntries) =>
                setForm((prev) => (prev ? { ...prev, compareEntries } : prev))
              }
            />

            <div className={styles.field}>
              <label className={styles.label} htmlFor="keyDifference">
                Key Difference
              </label>
              <textarea
                id="keyDifference"
                name="keyDifference"
                className={styles.textarea}
                value={form.keyDifference}
                onChange={handleChange}
                rows={3}
                placeholder="보다 is neutral; 쳐다보다 is pointed; 바라보다 lingers"
              />
            </div>
          </>
        )}

        {form.type === "honorificVocab" && (
          <div className={styles.twoColumnRow}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="honorificForm">
                Honorific Form (높임)
              </label>
              <input
                id="honorificForm"
                name="honorificForm"
                className={styles.input}
                value={form.honorificForm}
                onChange={handleChange}
                placeholder="드시다"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="humbleForm">
                Humble Form (겸양)
              </label>
              <input
                id="humbleForm"
                name="humbleForm"
                className={styles.input}
                value={form.humbleForm}
                onChange={handleChange}
              />
            </div>
          </div>
        )}

        {form.type === "confusable" && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="notesText">
              How They Differ (one per line)
            </label>
            <textarea
              id="notesText"
              name="notesText"
              className={styles.textarea}
              value={form.notesText}
              onChange={handleChange}
              rows={4}
              placeholder={"안: goes before the verb (안 가요)\n않: part of -지 않다 (가지 않아요)"}
            />
          </div>
        )}

        {form.type === "hanja" && (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="usage">
                Korean Reading
              </label>
              <input
                id="usage"
                name="usage"
                className={styles.input}
                value={form.usage}
                onChange={handleChange}
                placeholder="학"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="examplesText">
                Examples (one per line)
              </label>
              <textarea
                id="examplesText"
                name="examplesText"
                className={styles.textarea}
                value={form.examplesText}
                onChange={handleChange}
                rows={4}
                placeholder={"학생\n학교\n학습"}
              />
            </div>
          </>
        )}

        {form.type === "abbreviation" && (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="expandedPartsText">
                Expanded Parts (one per line)
              </label>
              <textarea
                id="expandedPartsText"
                name="expandedPartsText"
                className={styles.textarea}
                value={form.expandedPartsText}
                onChange={handleChange}
                rows={4}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="examplesText">
                Example
              </label>
              <textarea
                id="examplesText"
                name="examplesText"
                className={styles.textarea}
                value={form.examplesText}
                onChange={handleChange}
                rows={3}
              />
            </div>
          </>
        )}

        {form.type !== "hanja" &&
          form.type !== "abbreviation" &&
          form.type !== "compare" && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="examplesText">
              Examples (one per line)
            </label>
            <textarea
              id="examplesText"
              name="examplesText"
              className={styles.textarea}
              value={form.examplesText}
              onChange={handleChange}
              rows={4}
            />
          </div>
        )}

        {(form.type === "particle" ||
          form.type === "syntax" ||
          form.type === "sentenceFrame") && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="usagesText">
              Usages (one per line)
            </label>
            <textarea
              id="usagesText"
              name="usagesText"
              className={styles.textarea}
              value={form.usagesText}
              onChange={handleChange}
              rows={4}
            />
          </div>
        )}

        {form.type === "conjugation" && (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="notesText">
                Nuances (one per line)
              </label>
              <textarea
                id="notesText"
                name="notesText"
                className={styles.textarea}
                value={form.notesText}
                onChange={handleChange}
                rows={4}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="usage">
                Usage
              </label>
              <textarea
                id="usage"
                name="usage"
                className={styles.textarea}
                value={form.usage}
                onChange={handleChange}
                rows={3}
              />
            </div>
          </>
        )}

        {form.type === "idiom" && (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="englishEquivalent">
                English Equivalent
              </label>
              <input
                id="englishEquivalent"
                name="englishEquivalent"
                className={styles.input}
                value={form.englishEquivalent}
                onChange={handleChange}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="notesText">
                Notes (one per line)
              </label>
              <textarea
                id="notesText"
                name="notesText"
                className={styles.textarea}
                value={form.notesText}
                onChange={handleChange}
                rows={4}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="usage">
                Usage
              </label>
              <textarea
                id="usage"
                name="usage"
                className={styles.textarea}
                value={form.usage}
                onChange={handleChange}
                rows={3}
              />
            </div>
          </>
        )}

        {form.type === "vernacular" && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="region">
              Region (optional)
            </label>
            <input
              id="region"
              name="region"
              className={styles.input}
              value={form.region}
              onChange={handleChange}
            />
          </div>
        )}

        {(form.type === "honorificVocab" || form.type === "counter") && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="notesText">
              Notes (one per line)
            </label>
            <textarea
              id="notesText"
              name="notesText"
              className={styles.textarea}
              value={form.notesText}
              onChange={handleChange}
              rows={3}
            />
          </div>
        )}

        {form.type === "soundShape" && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="notesText">
              Related Forms (one per line)
            </label>
            <textarea
              id="notesText"
              name="notesText"
              className={styles.textarea}
              value={form.notesText}
              onChange={handleChange}
              rows={3}
              placeholder={"번쩍번쩍 — a bigger, stronger flash\n반짝이다 — to twinkle"}
            />
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="tagsText">
            Tags (comma separated)
          </label>
          <input
            id="tagsText"
            name="tagsText"
            className={styles.input}
            value={form.tagsText}
            onChange={handleChange}
            placeholder="grammar, slang, texting"
          />
        </div>
      </form>
    </Modal>
  );
}