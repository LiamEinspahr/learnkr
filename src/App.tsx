import { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import Header from "./components/primary-header/PrimaryHeader";
import HomePage from "./pages/home-page/HomePage"
import VocabularyPage from "./pages/vocabulary-page/VocabularyPage";
import NotesPage from "./pages/notes-page/NotesPage";
import CategoriesPage from "./pages/categories-page/CategoriesPage";
import ResourcesPage from "./pages/resources-page/ResourcesPage";
import CharactersPage from "./pages/characters-page/CharactersPage";
import PatternLabPage from "./pages/pattern-lab-page/PatternLabPage";
import PatternLabWordsPage from "./pages/pattern-lab-words-page/PatternLabWordsPage";

import type { User } from "firebase/auth";
import LoginPage from "./pages/login-page/LoginPage";
import { listenToAuthChanges, logout } from "./services/authService";
import { ALLOWED_EMAIL } from "./config/authConfig";
import DailyNotesPage from "./pages/dailynotes-page/DailyNotesPage";


export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = listenToAuthChanges((currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return unsubscribe;
  }, []);

  if (authLoading) {
    return <p>Loading...</p>;
  }

  if (!user) {
    return <LoginPage />;
  }

  if (user.email !== ALLOWED_EMAIL) {
    return (
      <main>
        <h1>Access denied</h1>
        <p>This app is private.</p>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </main>
    );
  }

  return (
      <div className="app">
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/vocabulary" element={<VocabularyPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/dailynotes" element={<DailyNotesPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/characters" element={<CharactersPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/pattern-lab" element={<PatternLabPage />} />
        <Route path="/pattern-lab-words" element={<PatternLabWordsPage />} />
      </Routes>
    </div>
  );
}
