import type { Column } from "../../../types/Column";
import type { VocabWord } from "../../../types/VocabWord";
import type {
  SortDirection,
  SortableVocabularyKey,
} from "../reducer/VocabularyPageTypes";
import styles from "./VocabularyPageTableHeaders.module.css";

type VocabularyPageTableHeadersProps = {
  visibleColumns: Column<VocabWord>[];
  sortKey: SortableVocabularyKey | null;
  sortDirection: SortDirection;
  onSort: (key: SortableVocabularyKey) => void;
};

function isSortableKey(key: keyof VocabWord): key is SortableVocabularyKey {
  return [
    "id",
    "korean",
    "english",
    "level",
    "needsReview",
    "lastReviewed",
    "lastModified",
  ].includes(key as SortableVocabularyKey);
}

export default function VocabularyPageTableHeaders({
  visibleColumns,
  sortKey,
  sortDirection,
  onSort,
}: VocabularyPageTableHeadersProps) {
  return (
    <thead>
      <tr>
        {visibleColumns.map((column) => {
          const key = column.key;

          if (!isSortableKey(key)) {
            return <th key={String(key)}>{column.label}</th>;
          }

          const isActive = sortKey === key;

          return (
            <th key={String(key)}>
              <button
                type="button"
                className={styles.sortButton}
                onClick={() => onSort(key)}
              >
                <span>{column.label}</span>
                <span className={styles.sortIndicator}>
                  {isActive ? (sortDirection === "asc" ? "▲" : "▼") : "↕"}
                </span>
              </button>
            </th>
          );
        })}
      </tr>
    </thead>
  );
}