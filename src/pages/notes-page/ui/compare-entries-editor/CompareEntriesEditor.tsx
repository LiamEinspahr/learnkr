import type { CompareEntry } from "../../../../types/notes/CompareNote";
import formStyles from "../add-note-modal/AddNoteModal.module.css";
import styles from "./CompareEntriesEditor.module.css";

type CompareEntriesEditorProps = {
  entries: CompareEntry[];
  onChange: (entries: CompareEntry[]) => void;
};

// A comparison needs at least two words, so those two can't be removed.
const MIN_ENTRIES = 2;

const PLACEHOLDERS: CompareEntry[] = [
  {
    word: "보다",
    meaning: "to see, to look",
    nuance: "The everyday, neutral word",
    example: "영화를 봤어요.",
  },
  {
    word: "쳐다보다",
    meaning: "to stare at",
    nuance: "Looking up at or straight at someone, often pointedly",
    example: "왜 나를 쳐다봐?",
  },
  {
    word: "바라보다",
    meaning: "to gaze at",
    nuance: "Looking at something for a while, often wistfully",
    example: "창밖을 바라봤어요.",
  },
];

export default function CompareEntriesEditor({
  entries,
  onChange,
}: CompareEntriesEditorProps) {
  function updateEntry(index: number, field: keyof CompareEntry, value: string) {
    onChange(
      entries.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, [field]: value } : entry
      )
    );
  }

  function addEntry() {
    onChange([...entries, { word: "", meaning: "", nuance: "", example: "" }]);
  }

  function removeEntry(index: number) {
    onChange(entries.filter((_, entryIndex) => entryIndex !== index));
  }

  return (
    <div className={formStyles.field}>
      <span className={formStyles.label}>Words to Compare</span>

      <div className={styles.entryList}>
        {entries.map((entry, index) => {
          const placeholder = PLACEHOLDERS[index];
          const idPrefix = `compare-entry-${index}`;

          return (
            <div key={index} className={styles.entry}>
              <div className={styles.entryHeader}>
                <span className={styles.entryNumber}>Word {index + 1}</span>
                {entries.length > MIN_ENTRIES && (
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => removeEntry(index)}
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className={formStyles.twoColumnRow}>
                <div className={styles.miniField}>
                  <label className={styles.miniLabel} htmlFor={`${idPrefix}-word`}>
                    Word
                  </label>
                  <input
                    id={`${idPrefix}-word`}
                    className={formStyles.input}
                    value={entry.word}
                    onChange={(event) =>
                      updateEntry(index, "word", event.target.value)
                    }
                    placeholder={placeholder?.word}
                    required
                  />
                </div>

                <div className={styles.miniField}>
                  <label
                    className={styles.miniLabel}
                    htmlFor={`${idPrefix}-meaning`}
                  >
                    Meaning
                  </label>
                  <input
                    id={`${idPrefix}-meaning`}
                    className={formStyles.input}
                    value={entry.meaning}
                    onChange={(event) =>
                      updateEntry(index, "meaning", event.target.value)
                    }
                    placeholder={placeholder?.meaning}
                  />
                </div>
              </div>

              <div className={styles.miniField}>
                <label className={styles.miniLabel} htmlFor={`${idPrefix}-nuance`}>
                  Nuance
                </label>
                <textarea
                  id={`${idPrefix}-nuance`}
                  className={formStyles.textarea}
                  value={entry.nuance}
                  onChange={(event) =>
                    updateEntry(index, "nuance", event.target.value)
                  }
                  rows={2}
                  placeholder={placeholder?.nuance}
                />
              </div>

              <div className={styles.miniField}>
                <label className={styles.miniLabel} htmlFor={`${idPrefix}-example`}>
                  Example
                </label>
                <input
                  id={`${idPrefix}-example`}
                  className={formStyles.input}
                  value={entry.example}
                  onChange={(event) =>
                    updateEntry(index, "example", event.target.value)
                  }
                  placeholder={placeholder?.example}
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className={`${formStyles.secondaryButton} ${styles.addButton}`}
        onClick={addEntry}
      >
        + Add Word
      </button>
    </div>
  );
}
