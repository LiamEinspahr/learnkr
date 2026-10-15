import { useNavigate } from "react-router-dom";
import styles from "./HomePage.module.css";

/* "Start Studying" used to write a test document to a top-level notes collection. Firestore rules
now only allow access under users/{uid}, so that write would fail; until the review screen exists
the button leads to the vocabulary table, where words can be reviewed. */
export default function HomePage() {
  const navigate = useNavigate();

  return (
    <main className="page">
      <div className="card">
        <h1>LearnKR</h1>
        <p className="muted-text">
          Practice Korean with flashcards and quizzes.
        </p>

        <button
          type="button"
          className={styles.buttonprimary}
          onClick={() => navigate("/vocabulary")}
        >
          Start Studying
        </button>
      </div>
    </main>
  );
}
