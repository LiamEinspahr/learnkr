import { Link } from "react-router-dom";
import styles from "./PrimaryHeader.module.css";

export default function PrimaryHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.primaryheader}>
          LearnKR
        </Link>
      </div>
    </header>
  );
}