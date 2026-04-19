import styles from "../VocabularyPage.module.css";
import type { Column } from "../../../types/Column";


function VocabularyPageTableHeaders({
  visibleColumns,
}: {
  visibleColumns: Column<VocabWord>[];
}) {
  return (
    <thead>
      <tr className={styles.headerRow}>
        {visibleColumns.map((col) => (
          <th key={String(col.key)} className={styles.th}>
            {col.label}
          </th>
        ))}
      </tr>
    </thead>
  );
}
export default VocabularyPageTableHeaders;