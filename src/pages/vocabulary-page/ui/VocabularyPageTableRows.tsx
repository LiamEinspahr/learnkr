import type { VocabWordRow } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";
import styles from "../VocabularyPage.module.css";

function renderCell(word: VocabWordRow, key: keyof VocabWordRow) {
  const value = word[key];

  /* A null lastReviewed is the expired-or-never state, and reads as an empty cell. */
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

  if (value instanceof Date) {
    return value.toLocaleDateString();
  }

  return String(value);
}

export default function VocabularyPageTableRows({
  words, 
  visibleColumns,
  selectedRowIds,
  onToggleRowSelection,
}: {
  words: VocabWordRow[];
  visibleColumns: Column<VocabWordRow>[];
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
