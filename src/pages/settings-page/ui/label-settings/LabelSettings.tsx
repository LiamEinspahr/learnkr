import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import {
  DEFAULT_NOTE_TYPE_LABELS,
  NOTE_TYPES,
  noteTypeLabelKey,
} from "../../../notes-page/data/noteTypes";
import {
  APP_PAGES,
  MAX_LABEL_LENGTH,
  getDefaultLabel,
  navLabelKey,
  pageTitleKey,
} from "../../../../settings/uiLabels";
import { updateUiSettings } from "../../../../settings/uiSettingsSync";
import { useUiSettings } from "../../../../settings/uiSettingsState";
import styles from "./LabelSettings.module.css";

/* Empty means "use the shipped name", which each field shows greyed out as its placeholder. */
function setLabel(key: string, text: string) {
  updateUiSettings((current) => {
    const labels = { ...current.labels };

    if (text.trim()) {
      labels[key] = text;
    } else {
      delete labels[key];
    }

    return { ...current, labels };
  });
}

export default function LabelSettings() {
  const { labels } = useUiSettings();
  const confirm = useConfirm();
  const changedCount = Object.keys(labels).length;

  async function handleResetAll() {
    const shouldReset = await confirm({
      title: "Reset all labels?",
      message: `${changedCount} renamed ${changedCount === 1 ? "label goes" : "labels go"} back to the shipped name.`,
      confirmLabel: "Reset Labels",
    });

    if (shouldReset) {
      updateUiSettings((current) => ({ ...current, labels: {} }));
    }
  }

  return (
    <section id="labels" className={`card ${styles.section}`}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Labels</h2>
          <p className={styles.sectionNote}>
            Leave a field empty to keep the shipped name shown in grey.
            {changedCount > 0 && ` ${changedCount} renamed.`}
          </p>
        </div>
        <button
          type="button"
          className={styles.resetAllButton}
          onClick={() => void handleResetAll()}
          disabled={changedCount === 0}
        >
          Reset All Labels
        </button>
      </div>

      <div className={styles.group}>
        <h3 className={styles.groupTitle}>Pages</h3>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Page</th>
              <th scope="col">Header link</th>
              <th scope="col">Page title</th>
            </tr>
          </thead>
          <tbody>
            {APP_PAGES.map((page) => (
              <tr key={page.id}>
                <th scope="row" className={styles.pageCell}>
                  <span className={styles.pageName}>{page.navLabel ?? page.title}</span>
                  <code className={styles.pagePath}>{page.path}</code>
                </th>
                <td>
                  {page.navLabel ? (
                    <LabelInput labelKey={navLabelKey(page.id)} labels={labels} />
                  ) : (
                    <span className={styles.notInHeader}>{page.note ?? "Not in the header"}</span>
                  )}
                </td>
                <td>
                  <LabelInput labelKey={pageTitleKey(page.id)} labels={labels} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.group}>
        <h3 className={styles.groupTitle}>Notes categories</h3>
        <p className={styles.groupDescription}>
          The filter buttons, the type dropdown and the tag on each note card.
        </p>
        <div className={styles.categoryGrid}>
          {NOTE_TYPES.map((type) => (
            <label key={type} className={styles.categoryField}>
              <span className={styles.categoryDefault}>{DEFAULT_NOTE_TYPE_LABELS[type]}</span>
              <LabelInput labelKey={noteTypeLabelKey(type)} labels={labels} />
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}

function LabelInput({ labelKey, labels }: { labelKey: string; labels: Record<string, string> }) {
  const defaultLabel = getDefaultLabel(labelKey);
  const isChanged = labelKey in labels;

  return (
    <input
      type="text"
      className={`${styles.input} ${isChanged ? styles.changedInput : ""}`}
      value={labels[labelKey] ?? ""}
      placeholder={defaultLabel}
      maxLength={MAX_LABEL_LENGTH}
      onChange={(event) => setLabel(labelKey, event.target.value)}
      aria-label={`Rename "${defaultLabel}"`}
    />
  );
}
