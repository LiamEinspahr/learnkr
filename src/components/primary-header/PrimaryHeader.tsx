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
        <Link to="/dailynotes" className={styles.primaryheader}>
          Daily Notes
        </Link>
        <Link to="/categories" className={styles.primaryheader}>
          Categories
        </Link>
        <Link to="/characters" className={styles.primaryheader}>
          Characters
        </Link>
        <Link to="/engine" className={styles.primaryheader}>
          Engine
        </Link>
        <Link to="/pattern-lab" className={styles.primaryheader}>
          Pattern Lab
        </Link>
        <Link to="/pattern-lab-words" className={styles.primaryheader}>
          Pattern Words
        </Link>
        <Link to="/resources" className={styles.primaryheader}>
          Resources
        </Link>
      </div>
    </header>
  );
}
