import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Modal from "../../../../components/modal/Modal";
import type { Note } from "../../../../types/notes/Note";
import type { NoteType } from "../../../../types/notes/NoteType";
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
};

const honorificOptions = ["casual", "polite", "formal"];

const noteTypeOptions: NoteType[] = [
  "abbreviation",
  "conjugation",
  "hanja",
  "idiom",
  "particle",
  "vernacular",
  "syntax",
];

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

function formatNoteType(type: NoteType) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function getPrimaryFieldLabel(type: NoteType) {
  switch (type) {
    case "abbreviation":
      return "Abbreviation";
    case "conjugation":
      return "Conjugation";
    case "hanja":
      return "Hanja Character";
    case "idiom":
      return "Idiom";
    case "particle":
      return "Particle";
    case "vernacular":
      return "Vernacular";
    case "syntax":
      return "Syntax / Structure";
    default:
      return "Text";
  }
}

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
              {noteTypeOptions.map((type) => (
                <option key={type} value={type}>
                  {formatNoteType(type)}
                </option>
              ))}
            </select>
          </div>

          {form.type !== "hanja" && (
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
        </div>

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
            required
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="meaning">
            Meaning
          </label>
          <input
            id="meaning"
            name="meaning"
            className={styles.input}
            value={form.meaning}
            onChange={handleChange}
            required
          />
        </div>

        {form.type !== "hanja" && (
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

        {(form.type === "conjugation" ||
          form.type === "idiom" ||
          form.type === "particle" ||
          form.type === "vernacular" ||
          form.type === "syntax") && (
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

        {(form.type === "particle" || form.type === "syntax") && (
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