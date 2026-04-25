import styles from "./HomePage.module.css";
import { collection, addDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";

// eslint-disable-next-line react-refresh/only-export-components
export async function addTestNote() {
  await addDoc(collection(db, "notes"), {
    type: "abbreviation",
    text: "ㅋㅋ",
    meaning: "lol",
    createdAt: new Date(),
  });
}

export default function HomePage() {
  return (
    <main className="page">
      <div className="card">
        <h1>LearnKR</h1>
        <p className="muted-text">
          Practice Korean with flashcards and quizzes.
        </p>

        <button className={styles.buttonprimary} onClick={addTestNote}>Start Studying</button>
      </div>
    </main>
  );
}