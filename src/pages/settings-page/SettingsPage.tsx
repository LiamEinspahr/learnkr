import ConfirmDialogProvider from "../../components/confirm-dialog/ConfirmDialogProvider";
import { usePageTitle } from "../../settings/uiLabels";
import { useSaveStatus, type SaveStatus } from "../../settings/uiSettingsSync";
import ColorSettings from "./ui/color-settings/ColorSettings";
import LabelSettings from "./ui/label-settings/LabelSettings";
import ThemePreview from "./ui/theme-preview/ThemePreview";
import styles from "./SettingsPage.module.css";

export default function SettingsPage() {
  return (
    <ConfirmDialogProvider>
      <SettingsPageContent />
    </ConfirmDialogProvider>
  );
}

/* Everything is on one page, nothing behind a menu: the bar at the top stays in view while you
scroll, with a sample of the theme to watch as you pick colors and the save state. */
function SettingsPageContent() {
  const pageTitle = usePageTitle("settings");
  const saveStatus = useSaveStatus();

  return (
    <main className={`page ${styles.page}`}>
      <div className={`card ${styles.intro}`}>
        <h1 className={styles.title}>{pageTitle}</h1>
        <p className={`muted-text ${styles.description}`}>
          Theme colors and the names of parts of the app. Changes apply as you make them and are
          saved to your account, so they follow you to other devices.
        </p>
      </div>

      <div className={styles.stickyBar}>
        <nav className={styles.jumpLinks} aria-label="Settings sections">
          <a href="#colors">Colors</a>
          <a href="#labels">Labels</a>
        </nav>
        <ThemePreview />
        <p className={`${styles.saveStatus} ${saveStatus.state === "error" ? styles.saveError : ""}`} role="status">
          {describeSaveStatus(saveStatus)}
        </p>
      </div>

      <ColorSettings />
      <LabelSettings />
    </main>
  );
}

function describeSaveStatus(status: SaveStatus): string {
  switch (status.state) {
    case "idle":
      return "Changes save automatically";
    case "pending":
      return "Saving…";
    case "saved":
      return "Saved";
    case "error":
      return `Not saved: ${status.message}`;
  }
}
