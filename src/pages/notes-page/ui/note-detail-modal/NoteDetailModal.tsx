import Modal from "../../../../components/modal/Modal";
import type { Note } from "../../../../types/notes/Note";
import {
  NUMBER_SYSTEM_LABELS,
  SOUND_SHAPE_KIND_LABELS,
  formatNoteType,
} from "../../data/noteTypes";
import styles from "./NoteDetailModal.module.css";

type NoteDetailModalProps = {
  isOpen: boolean;
  onClose: () => void;
  note: Note | null;
};

function formatChipLabel(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function renderList(items: string[]) {
  if (items.length === 0) {
    return <p className={styles.emptyText}>None</p>;
  }

  return (
    <ul className={styles.list}>
      {items.map((item, index) => (
        <li key={`${item}-${index}`} className={styles.listItem}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function renderMedium(medium: string) {
  const values = medium === "both" ? ["written", "spoken"] : [medium];

  return (
    <div className={styles.chipRow}>
      {values.map((value) => (
        <span key={value} className={styles.chip}>
          {formatChipLabel(value)}
        </span>
      ))}
    </div>
  );
}

function renderHonorificLevels(levels: string[]) {
  const values = levels.includes("all")
    ? ["casual", "polite", "formal"]
    : levels;

  if (values.length === 0) {
    return <p className={styles.emptyText}>None</p>;
  }

  return (
    <div className={styles.chipRow}>
      {values.map((level) => (
        <span key={level} className={styles.chip}>
          {formatChipLabel(level)}
        </span>
      ))}
    </div>
  );
}

function renderCompareField(title: string, value: string) {
  if (!value) {
    return null;
  }

  return (
    <div className={styles.compareField}>
      <h4 className={styles.sectionTitle}>{title}</h4>
      <p className={styles.bodyText}>{value}</p>
    </div>
  );
}

function renderTags(tags?: string[]) {
  if (!tags || tags.length === 0) {
    return <p className={styles.emptyText}>No tags</p>;
  }

  return (
    <div className={styles.chipRow}>
      {tags.map((tag) => (
        <span key={tag} className={styles.tag}>
          #{tag}
        </span>
      ))}
    </div>
  );
}

function MediumHonorificRow({
  medium,
  honorificLevels,
}: {
  medium: string;
  honorificLevels: string[];
}) {
  return (
    <div className={styles.twoColumnRow}>
      <section className={styles.panel}>
        <h3 className={styles.sectionTitle}>Medium</h3>
        {renderMedium(medium)}
      </section>

      <section className={styles.panel}>
        <h3 className={styles.sectionTitle}>Honorific Levels</h3>
        {renderHonorificLevels(honorificLevels)}
      </section>
    </div>
  );
}

function NoteFields({ note }: { note: Note }) {
  switch (note.type) {
    case "hanja":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Hanja</h3>
              <p className={styles.primaryValue}>{note.character}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Korean Reading</h3>
              <p className={styles.bodyText}>{note.koreanReading}</p>
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "abbreviation":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Abbreviation</h3>
              <p className={styles.primaryValue}>{note.text}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Expanded Parts</h3>
              {renderList(note.expandedParts)}
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>

            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Example</h3>
              <p className={styles.bodyText}>{note.example}</p>
            </section>
          </div>
        </>
      );

    case "conjugation":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Conjugation</h3>
              <p className={styles.primaryValue}>{note.text}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Nuances</h3>
              {renderList(note.nuances)}
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Usage</h3>
              <p className={styles.bodyText}>{note.usage}</p>
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "idiom":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Idiom</h3>
              <p className={styles.primaryValue}>{note.text}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>English Equivalent</h3>
              <p className={styles.bodyText}>
                {note.englishEquivalent || "None"}
              </p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>

            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Notes</h3>
              {renderList(note.notes)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Usage</h3>
              <p className={styles.bodyText}>{note.usage}</p>
            </section>
          </div>
        </>
      );

    case "particle":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Particle</h3>
              <p className={styles.primaryValue}>{note.particle}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Usages</h3>
              {renderList(note.usages)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "vernacular":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Vernacular</h3>
              <p className={styles.primaryValue}>{note.text}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Region</h3>
              <p className={styles.bodyText}>{note.region || "Not regional"}</p>
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "syntax":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Syntax</h3>
              <p className={styles.primaryValue}>{note.structure}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Usages</h3>
              {renderList(note.usages)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "sentenceFrame":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Sentence Frame</h3>
              <p className={styles.primaryValue}>{note.frame}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <MediumHonorificRow
              medium={note.medium}
              honorificLevels={note.honorificLevels}
            />

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Usages</h3>
              {renderList(note.usages)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "confusable":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Words</h3>
              <p className={styles.primaryValue}>{note.words.join(" vs ")}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>How They Differ</h3>
              {renderList(note.differences)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "honorificVocab":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Plain Form</h3>
              <p className={styles.primaryValue}>{note.plain}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Honorific (높임)</h3>
              <p className={styles.primaryValue}>{note.honorific || "None"}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Humble (겸양)</h3>
              <p className={styles.primaryValue}>{note.humble || "None"}</p>
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Notes</h3>
              {renderList(note.notes)}
            </section>
          </div>
        </>
      );

    case "counter":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Counter</h3>
              <p className={styles.primaryValue}>{note.counter}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>What It Counts</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Number System</h3>
              <p className={styles.bodyText}>
                {NUMBER_SYSTEM_LABELS[note.numberSystem]}
              </p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Notes</h3>
              {renderList(note.notes)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "soundShape":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Word</h3>
              <p className={styles.primaryValue}>{note.text}</p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Meaning</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.detailsGrid}>
            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Type</h3>
              <p className={styles.bodyText}>
                {SOUND_SHAPE_KIND_LABELS[note.kind]}
              </p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Related Forms</h3>
              {renderList(note.relatedForms)}
            </section>

            <section className={`${styles.panel} ${styles.fullWidth}`}>
              <h3 className={styles.sectionTitle}>Examples</h3>
              {renderList(note.examples)}
            </section>
          </div>
        </>
      );

    case "compare":
      return (
        <>
          <div className={styles.heroRow}>
            <section className={styles.panelAccent}>
              <h3 className={styles.sectionTitle}>Words</h3>
              <p className={styles.primaryValue}>
                {note.entries.map((entry) => entry.word).join(" / ")}
              </p>
            </section>

            <section className={styles.panel}>
              <h3 className={styles.sectionTitle}>Shared Idea</h3>
              <p className={styles.bodyText}>{note.meaning}</p>
            </section>
          </div>

          <div className={styles.compareGrid}>
            {note.entries.map((entry, index) => (
              <section
                key={`${entry.word}-${index}`}
                className={styles.compareColumn}
              >
                <p className={styles.compareWord}>{entry.word}</p>
                {renderCompareField("Meaning", entry.meaning)}
                {renderCompareField("Nuance", entry.nuance)}
                {renderCompareField("Example", entry.example)}
              </section>
            ))}
          </div>

          <section className={styles.panel}>
            <h3 className={styles.sectionTitle}>Key Difference</h3>
            {note.keyDifference ? (
              <p className={`${styles.bodyText} ${styles.preLine}`}>
                {note.keyDifference}
              </p>
            ) : (
              <p className={styles.emptyText}>None</p>
            )}
          </section>
        </>
      );

    default:
      return null;
  }
}

export default function NoteDetailModal({
  isOpen,
  onClose,
  note,
}: NoteDetailModalProps) {
  if (!note) {
    return null;
  }

  const footer = (
    <button type="button" className={styles.closeButton} onClick={onClose}>
      Close
    </button>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={note.meaning}
      footer={footer}
      className={styles.wideModal}
    >
      <div className={styles.content}>
        <div className={styles.metaRow}>
          <span className={styles.category}>{formatNoteType(note.type)}</span>
          <span className={styles.modified}>
            Updated {note.lastModified.toLocaleDateString()}
          </span>
        </div>

        <NoteFields note={note} />

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Tags</h3>
          {renderTags(note.tags)}
        </section>
      </div>
    </Modal>
  );
}