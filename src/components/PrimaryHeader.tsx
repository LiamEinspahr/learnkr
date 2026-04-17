import { Link } from "react-router-dom";
import styles from "./PrimaryHeader.module.css";

export default function PrimaryHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.primaryheader}>
          Home
        </Link>
        <Link to="/vocabulary" className={styles.primaryheader}>
          Vocabulary
        </Link>
        <Link to="/notes" className={styles.primaryheader}>
          Notes
        </Link>
        <Link to="/graphs" className={styles.primaryheader}>
          Graphs
        </Link>
        <Link to="/resources" className={styles.primaryheader}>
          Resources
        </Link>
      </div>
    </header>
  );
}