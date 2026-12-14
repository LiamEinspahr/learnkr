import styles from "./ThemePreview.module.css";

/* A small sample painted with the theme variables, so a color you are picking is visible even
when nothing on the Settings page itself uses it. Point at a button to see its hover shade. */
export default function ThemePreview() {
  return (
    <div className={styles.preview} aria-label="Theme sample">
      <span className={styles.panel}>
        Panel <span className={styles.muted}>muted</span>
      </span>
      <span className={styles.raised}>Raised</span>
      <span className={`${styles.button} ${styles.primary}`}>Primary</span>
      <span className={`${styles.button} ${styles.secondary}`}>Secondary</span>
      <span className={`${styles.button} ${styles.raspberry}`}>Raspberry</span>
      <span className={`${styles.button} ${styles.magenta}`}>Magenta</span>
      <span className={`${styles.button} ${styles.blue}`}>Blue</span>
      <span className={`${styles.button} ${styles.red}`}>Red</span>
      <span className={styles.okay}>✓ Green</span>
      <span className={styles.highlight}>! Highlight</span>
    </div>
  );
}
