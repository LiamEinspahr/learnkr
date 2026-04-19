import { useState } from "react";
import Modal from "../../../../components/modal/Modal"
import type { VocabWord } from "../../../../types/VocabWord";
import type { HonorificLevel } from "../../../../types/HonorificLevel";
import styles from "./AddVocabularyModal.module.css";
import type { ProficiencyLevel } from "../../../../types/ProficiencyLevel";

type AddVocabularyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (newWord: VocabWord) => void;
};

type AddVocabularyFormState = {
  korean: string;
  english: string;
  honorificLevels: HonorificLevel[];
  level: ProficiencyLevel;
  needsReview: boolean;
  nuanceText: string;
  extraNotesText: string;
};

const initialFormState: AddVocabularyFormState = {
  korean: "",
  english: "",
  honorificLevels: [],
  level: "beginner 1",
  needsReview: true,
  nuanceText: "",
  extraNotesText: "",
};

const honorificOptions: HonorificLevel[] = ["casual", "polite", "formal"];

export default function AddVocabularyModal({
  isOpen,
  onClose,
  onSubmit,
}: AddVocabularyModalProps) {
  const [form, setForm] = useState<AddVocabularyFormState>(initialFormState);

  function handleChange(
    event: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) {
    const { name, value, type } = event.target;

    setForm((prev) => ({
      ...prev,
      [name]:
        type === "checkbox" && "checked" in event.target
          ? event.target.checked
          : value,
    }));
  }

  function handleHonorificToggle(level: HonorificLevel) {
    setForm((prev) => {
      const alreadySelected = prev.honorificLevels.includes(level);

      return {
        ...prev,
        honorificLevels: alreadySelected
          ? prev.honorificLevels.filter((item) => item !== level)
          : [...prev.honorificLevels, level],
      };
    });
  }

  function handleClose() {
    setForm(initialFormState);
    onClose();
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const newVocab: VocabWord = {
      id: Date.now(),
      korean: form.korean.trim(),
      english: form.english.trim(),
      honorificLevels: form.honorificLevels,
      level: form.level, // must exist in form state
      needsReview: form.needsReview,
      lastReviewed: new Date(),
      lastModified: new Date(),
      nuance: form.nuanceText.trim(),
      extraNotes: form.extraNotesText.trim(),
    };

    onSubmit(newVocab);
    setForm(initialFormState);
    onClose();
  }

  const footer = (
    <>
      <button type="button" className={styles.secondaryButton} onClick={handleClose}>
        Cancel
      </button>
      <button type="submit" form="add-word-form" className={styles.primaryButton}>
        Save Word
      </button>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Add Vocabulary" footer={footer}>
      <form id="add-word-form" className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="korean">
            Korean
          </label>
          <input
            id="korean"
            name="korean"
            className={styles.input}
            value={form.korean}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="english">
            English
          </label>
          <input
            id="english"
            name="english"
            className={styles.input}
            value={form.english}
            onChange={handleChange}
            required
          />
        </div>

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

        <div className={styles.field}>
          <label className={styles.label}>Level</label>
          <select
            name="level"
            value={form.level}
            onChange={handleChange}
            className={styles.input}
          >
            <option value="beginner 1">Beginner 1</option>
            <option value="beginner 2">Beginner 2</option>
            <option value="intermediate 1">Intermediate 1</option>
            <option value="intermediate 2">Intermediate 2</option>
            <option value="advanced 1">Advanced 1</option>
            <option value="advanced 2">Advanced 2</option>
          </select>
        </div>

        <div className={styles.fieldCheckbox}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              name="needsReview"
              checked={form.needsReview}
              onChange={handleChange}
            />
            <span>Needs Review</span>
          </label>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="nuanceText">
            Nuance
          </label>
          <input
            id="nuanceText"
            name="nuanceText"
            className={styles.input}
            value={form.nuanceText}
            onChange={handleChange}
            placeholder="Write notes related to 눈치"
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="extraNotesText">
            Extra Notes
          </label>
          <textarea
            id="extraNotesText"
            name="extraNotesText"
            className={styles.textarea}
            value={form.extraNotesText}
            onChange={handleChange}
            placeholder="Write extraneous notes here"
            rows={4}
          />
        </div>
      </form>
    </Modal>
  );
}