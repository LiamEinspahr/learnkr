import type { VocabWord } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";
import styles from "../VocabularyPage.module.css";

function renderCell(word: VocabWord, key: keyof VocabWord) {
  const value = word[key];

  if (value === undefined || value === null || value === "") {
    return "";
  }

  if (key === "korean" && typeof value === "string") {
    return <span className={styles.koreanCell}>{value}</span>;
  }

  if (key === "needsReview" && typeof value === "boolean") {
    return (
      <span className={value ? styles.reviewTrue : styles.reviewFalse}>
        {value ? "review ✗" : "don't review ✓"}
      </span>
    );
  }

  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (typeof value === "object" && !(value instanceof Date)) {
    return Object.entries(value)
      .filter(([, entryValue]) => entryValue)
      .map(([entryKey]) => entryKey)
      .join(", ");
  }

  if (value instanceof Date) {
    return value.toLocaleDateString();
  }

  if (typeof value === "boolean") {
    return value ? "✓" : "✗";
  }

  return String(value);
}

export default function VocabularyPageTableRows({
  words, 
  visibleColumns,
  selectedRowIds,
  onToggleRowSelection,
}: {
  words: VocabWord[];
  visibleColumns: Column<VocabWord>[];
  selectedRowIds: number[];
  onToggleRowSelection: (rowId: number) => void;
}) {
  return (
    <tbody>
      {words.map((word) => {
        const isSelected = selectedRowIds.includes(word.id);

        return (
          <tr
            key={word.id}
            className={`${styles.row} ${isSelected ? styles.selectedRow : ""}`}
            onDoubleClick={() => onToggleRowSelection(word.id)}
            title="Double-click to select"
          >
            {visibleColumns.map((col) => (
              <td key={String(col.key)} className={styles.td}>
                {renderCell(word, col.key)}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}
