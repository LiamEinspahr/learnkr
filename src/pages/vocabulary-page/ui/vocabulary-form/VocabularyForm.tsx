import { useState } from "react";
import type { SyntheticEvent } from "react";
import styles from "./VocabularyForm.module.css";

/* Only the word itself. Review state belongs to the word's flashcard and changes by answering it
(Mark Reviewed / Forgot, or the review screen), never by editing the word: a checkbox here would
let saving an unrelated edit rewrite the schedule. */
export type VocabularyFormValues = {
  korean: string;
  english: string;
  nuanceText: string;
  extraNotesText: string;
};

type VocabularyFormProps = {
  formId: string;
  initialValues: VocabularyFormValues;
  onSubmit: (values: VocabularyFormValues) => void;
};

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
