import type { VocabWord } from "../../types/VocabWord";
import type { Column } from "../../types/Column";
import styles from "./VocabularyPage.module.css";

const columns: Column<VocabWord>[] = [
  { key: "id", label: "ID", isVisible: true },
  { key: "korean", label: "Korean", isVisible: true },
  { key: "english", label: "English", isVisible: true },
  { key: "honorificLevels", label: "Honorific Levels", isVisible: true },
  { key: "needsReview", label: "Needs Review?", isVisible: true },
  { key: "lastReviewed", label: "Last Reviewed", isVisible: true },
  { key: "lastModified", label: "Last Modified", isVisible: false },
  { key: "nuance", label: "Nuance", isVisible: false },
  { key: "extraNotes", label: "Extra Notes", isVisible: false },
];

const testVocabWords: VocabWord[] = [
  {
    id: 1,
    korean: "안녕하세요",
    english: "hello",
    honorificLevels: ["polite"],
    needsReview: true,
    lastReviewed: new Date(),
    lastModified: new Date(),
    nuance: ["greeting"],
    extraNotes: ["formal setting"],
  },
  {
    id: 2,
    korean: "잘 자",
    english: "good night",
    honorificLevels: ["casual"],
    needsReview: false,
    lastReviewed: new Date(),
    lastModified: new Date(),
    nuance: ["greeting"],
    extraNotes: [],
  },
  {
    id: 3,
    korean: "좋은 꿈꿔요",
    english: "sweet dreams",
    honorificLevels: ["polite"],
    needsReview: true,
    lastReviewed: new Date(),
    lastModified: new Date(),
    nuance: ["good night"],
    extraNotes: [],
  },
];

const visibleColumns = columns.filter((col) => col.isVisible);

function VocabularyPageTableHeaders() {
  return (
    <thead>
      <tr className={styles.headerRow}>
        {visibleColumns.map((col) => (
          <th key={col.key as string} className={styles.th}>
            {col.label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function VocabularyPageTableRows() {
  return (
    <tbody>
      {testVocabWords.map((word) => (
        <tr key={word.id} className={styles.row}>
          {visibleColumns.map((col) => (
            <td key={col.key as string} className={styles.td}>
              {renderCell(word, col.key)}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

function renderCell(word: VocabWord, key: keyof VocabWord) {
const value = word[key];

if (key === "korean" && typeof value === "string") {
return <span className={styles.koreanCell}>{value}</span>;
}

if (key === "needsReview" && typeof value === "boolean") {
return (
    <span className={value ? styles.reviewTrue : styles.reviewFalse}>
    {value ? "review ✓" : "don't review ✗"}
    </span>
);
}

if (Array.isArray(value)) {
return value.join(", ");
}

if (value instanceof Date) {
return value.toLocaleDateString();
}

if (typeof value === "boolean") {
return value ? "✓" : "✗";
}

return String(value);
}

export default function VocabularyPage() {
  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <h1 className={styles.title}>Vocabulary</h1>
        <p className={`muted-text ${styles.description}`}>
          Browse your Korean vocabulary list.
        </p>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <VocabularyPageTableHeaders />
            <VocabularyPageTableRows />
          </table>
        </div>
      </div>
    </main>
  );
}