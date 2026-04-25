import { loginWithGoogle } from "../../services/authService";
import styles from "./LoginPage.module.css";



export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1>LearnKR</h1>
        <p>Sign in to access your Korean learning app.</p>

        <button type="button" onClick={loginWithGoogle}>
          Sign in with Google
        </button>
      </div>
    </main>
  );
}