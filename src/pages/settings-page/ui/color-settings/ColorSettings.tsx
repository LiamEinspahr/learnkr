import { useState } from "react";
import { useConfirm } from "../../../../components/confirm-dialog/useConfirm";
import {
  THEME_COLORS,
  THEME_COLOR_GROUPS,
  normalizeHexColor,
  resolveThemeColor,
  type ThemeColor,
} from "../../../../settings/themeColors";
import { updateUiSettings } from "../../../../settings/uiSettingsSync";
import { useUiSettings } from "../../../../settings/uiSettingsState";
import styles from "./ColorSettings.module.css";

const COLOR_LABELS = new Map(THEME_COLORS.map((color) => [color.name, color.label]));

function setColor(name: string, value: string) {
  updateUiSettings((current) => ({ ...current, colors: { ...current.colors, [name]: value } }));
}

function resetColor(name: string) {
  updateUiSettings((current) => {
    const { [name]: _removed, ...colors } = current.colors;
    return { ...current, colors };
  });
}

export default function ColorSettings() {
  const { colors } = useUiSettings();
  const confirm = useConfirm();
  const changedCount = Object.keys(colors).length;

  async function handleResetAll() {
    const shouldReset = await confirm({
      title: "Reset all colors?",
      message: `${changedCount} changed ${changedCount === 1 ? "color goes" : "colors go"} back to the shipped theme.`,
      confirmLabel: "Reset Colors",
    });

    if (shouldReset) {
      updateUiSettings((current) => ({ ...current, colors: {} }));
    }
  }

  return (
    <section id="colors" className={`card ${styles.section}`}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Colors</h2>
          <p className={styles.sectionNote}>
            {changedCount === 0 ? "Shipped theme" : `${changedCount} changed`}
          </p>
        </div>
        <button
          type="button"
          className={styles.resetAllButton}
          onClick={() => void handleResetAll()}
          disabled={changedCount === 0}
        >
          Reset All Colors
        </button>
      </div>

      {THEME_COLOR_GROUPS.map((group) => (
        <div key={group.id} className={styles.group}>
          <h3 className={styles.groupTitle}>{group.title}</h3>
          {group.description && <p className={styles.groupDescription}>{group.description}</p>}
          <div className={styles.rows}>
            {THEME_COLORS.filter((color) => color.group === group.id).map((color) => (
              <ColorRow key={color.name} color={color} overrides={colors} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function ColorRow({ color, overrides }: { color: ThemeColor; overrides: Record<string, string> }) {
  const isChanged = color.name in overrides;
  const value = resolveThemeColor(color.name, overrides);
  const followedLabel = color.followsColor ? COLOR_LABELS.get(color.followsColor) : undefined;

  return (
    <div className={`${styles.row} ${isChanged ? styles.changedRow : ""}`}>
      <input
        type="color"
        className={styles.swatch}
        value={value}
        onChange={(event) => setColor(color.name, event.target.value)}
        aria-label={`${color.label} color`}
      />
      <div className={styles.info}>
        <div className={styles.nameLine}>
          <span className={styles.name}>{color.label}</span>
          <code className={styles.variable}>--{color.name}</code>
        </div>
        <p className={styles.description}>
          {color.description}
          {followedLabel && !isChanged && ` Follows ${followedLabel}.`}
        </p>
      </div>
      <HexInput value={value} label={color.label} onCommit={(hex) => setColor(color.name, hex)} />
      <button
        type="button"
        className={styles.resetButton}
        onClick={() => resetColor(color.name)}
        disabled={!isChanged}
        title={followedLabel ? `Follow ${followedLabel} again` : `Back to ${color.defaultValue}`}
      >
        Reset
      </button>
    </div>
  );
}

/* For typing or pasting a code. A complete six-digit code applies as you type; a short one
(#abc) or a half-typed one is settled when you leave the field. */
function HexInput({
  value,
  label,
  onCommit,
}: {
  value: string;
  label: string;
  onCommit: (hex: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [shownValue, setShownValue] = useState(value);

  // The picker or a reset changed the color: show the new code.
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(value);
  }

  function handleChange(text: string) {
    setDraft(text);

    if (/^#?[0-9a-fA-F]{6}$/.test(text.trim())) {
      onCommit(normalizeHexColor(text)!);
    }
  }

  function handleBlur() {
    const hex = normalizeHexColor(draft);

    if (hex && hex !== value) {
      onCommit(hex);
    } else {
      setDraft(value);
    }
  }

  return (
    <input
      type="text"
      className={styles.hexInput}
      value={draft}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
      spellCheck={false}
      maxLength={7}
      aria-label={`${label} hex code`}
    />
  );
}
