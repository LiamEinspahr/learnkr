import styles from "./HomePage.module.css";

export default function HomePage() {
  return (
    <main className="page">
      <div className="card">
        <h1>LearnKR</h1>
        <p className="muted-text">
          Practice Korean with flashcards and quizzes.
        </p>

        <button className={styles.buttonprimary}>Start Studying</button>
      </div>
    </main>
  );
}