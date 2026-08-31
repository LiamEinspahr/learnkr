import type { Column } from "../../../../types/Column";
import type { VocabWordRow } from "../../../../types/VocabWord";
import Modal from "../../../../components/modal/Modal";
import styles from "./ColumnSettingsModal.module.css";

type ColumnSettingsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  columns: Column<VocabWordRow>[];
  onToggleColumn: (key: keyof VocabWordRow) => void;
  onResetColumns: () => void;
};

export default function ColumnSettingsModal({
  isOpen,
  onClose,
  columns,
  onToggleColumn,
  onResetColumns,
}: ColumnSettingsModalProps) {
  const footer = (
    <>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onResetColumns}
      >
        Reset
      </button>

      <button
        type="button"
        className={styles.primaryButton}
        onClick={onClose}
      >
        Done
      </button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Column Settings"
      footer={footer}
    >
      <div className={styles.content}>
        <p className={styles.description}>
          Choose which columns are visible in the vocabulary table.
        </p>

        <div className={styles.columnList}>
          {columns.map((column) => (
            <label key={column.key as string} className={styles.columnItem}>
              <input
                type="checkbox"
                checked={column.isVisible}
                onChange={() => onToggleColumn(column.key)}
              />
              <span>{column.label}</span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}