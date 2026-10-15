import type { VocabWordRow } from "../../../types/VocabWord";
import type { Column } from "../../../types/Column";
import styles from "../VocabularyPage.module.css";

const CARD_STATE_LABELS: Record<VocabWordRow["cardState"], string> = {
  new: "New",
  learning: "Learning",
  review: "Review",
  relearning: "Relearning",
};

function renderCell(word: VocabWordRow, key: keyof VocabWordRow) {
  const value = word[key];

  /* A null date (never reviewed, or a new card with no due date yet) reads as an empty cell. */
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

  if (key === "cardState" && typeof value === "string") {
    return CARD_STATE_LABELS[value as VocabWordRow["cardState"]];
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
  selectedRowIds: string[];
  onToggleRowSelection: (rowId: string) => void;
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
