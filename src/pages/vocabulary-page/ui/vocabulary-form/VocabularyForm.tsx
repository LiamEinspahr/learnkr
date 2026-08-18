import { useState } from "react";
import type { SyntheticEvent } from "react";
import type { HonorificLevel } from "../../../../types/HonorificLevel";
import type { ProficiencyLevel } from "../../../../types/ProficiencyLevel";
import styles from "./VocabularyForm.module.css";

export type VocabularyFormValues = {
  korean: string;
  english: string;
  honorificLevels: HonorificLevel[];
  level: ProficiencyLevel;
  needsReview: boolean;
  nuanceText: string;
  extraNotesText: string;
};

type VocabularyFormProps = {
  formId: string;
  initialValues: VocabularyFormValues;
  onSubmit: (values: VocabularyFormValues) => void;
};

const honorificOptions: HonorificLevel[] = ["casual", "polite", "formal"];

const levelOptions: ProficiencyLevel[] = [
  "beginner 1",
  "beginner 2",
  "intermediate 1",
  "intermediate 2",
  "advanced 1",
  "advanced 2",
];

function toggleArrayValue<T extends string>(values: T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

export default function VocabularyForm({
  formId,
  initialValues,
  onSubmit,
}: VocabularyFormProps) {
  const [form, setForm] = useState<VocabularyFormValues>(initialValues);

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
    setForm((prev) => ({
      ...prev,
      honorificLevels: toggleArrayValue(prev.honorificLevels, level),
    }));
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    onSubmit({
      ...form,
      korean: form.korean.trim(),
      english: form.english.trim(),
      nuanceText: form.nuanceText.trim(),
      extraNotesText: form.extraNotesText.trim(),
    });
  }

  return (
    <form id={formId} className={styles.form} onSubmit={handleSubmit}>
      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Core</legend>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${formId}-korean`}>
            Korean
          </label>
          <input
            id={`${formId}-korean`}
            name="korean"
            className={styles.input}
            value={form.korean}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${formId}-english`}>
            English
          </label>
          <input
            id={`${formId}-english`}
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

        <div className={styles.twoColumn}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${formId}-level`}>
              Level
            </label>
            <select
              id={`${formId}-level`}
              name="level"
              value={form.level}
              onChange={handleChange}
              className={styles.input}
            >
              {levelOptions.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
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
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Notes</legend>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${formId}-nuanceText`}>
            Nuance
          </label>
          <input
            id={`${formId}-nuanceText`}
            name="nuanceText"
            className={styles.input}
            value={form.nuanceText}
            onChange={handleChange}
            placeholder="Write notes related to nuance"
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${formId}-extraNotesText`}>
            Extra Notes
          </label>
          <textarea
            id={`${formId}-extraNotesText`}
            name="extraNotesText"
            className={styles.textarea}
            value={form.extraNotesText}
            onChange={handleChange}
            placeholder="Write extraneous notes here"
            rows={5}
          />
        </div>
      </fieldset>
    </form>
  );
}
