import { useNavigate } from "react-router-dom";
import styles from "./HomePage.module.css";
import { usePageTitle } from "../../settings/uiLabels";

/* "Start Studying" opens the review screen's deck list. (It used to write a test document to a
top-level notes collection, which the Firestore rules now refuse.) */
export default function HomePage() {
  const pageTitle = usePageTitle("home");
  const navigate = useNavigate();

  return (
    <main className="page">
      <div className="card">
        <h1>{pageTitle}</h1>
        <p className="muted-text">
          Practice Korean with flashcards and quizzes.
        </p>

        <button
          type="button"
          className={styles.buttonprimary}
          onClick={() => navigate("/review")}
        >
          Start Studying
        </button>
      </div>
    </main>
  );
}
