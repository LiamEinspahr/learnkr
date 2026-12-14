import { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import Header from "./components/primary-header/PrimaryHeader";
import HomePage from "./pages/home-page/HomePage"
import VocabularyPage from "./pages/vocabulary-page/VocabularyPage";
import NotesPage from "./pages/notes-page/NotesPage";
import CategoriesPage from "./pages/categories-page/CategoriesPage";
import ResourcesPage from "./pages/resources-page/ResourcesPage";
import CharactersPage from "./pages/characters-page/CharactersPage";
import EnginePage from "./pages/engine-page/EnginePage";
import type { User } from "firebase/auth";
import LoginPage from "./pages/login-page/LoginPage";
import { listenToAuthChanges, logout } from "./services/authService";
import { ALLOWED_EMAIL } from "./config/authConfig";
import DailyNotesPage from "./pages/dailynotes-page/DailyNotesPage";
import ReviewPage from "./pages/review-page/ReviewPage";
import BrowsePage from "./pages/browse-page/BrowsePage";
import NotetypesPage from "./pages/notetypes-page/NotetypesPage";
import SettingsPage from "./pages/settings-page/SettingsPage";
import { loadUiSettings } from "./settings/uiSettingsSync";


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

  // Theme colors and renamed labels follow the account, so they load once you are signed in.
  const allowedUserId = user && user.email === ALLOWED_EMAIL ? user.uid : null;

  useEffect(() => {
    if (allowedUserId) {
      loadUiSettings(allowedUserId).catch((error) =>
        console.error("Failed to load settings:", error)
      );
    }
  }, [allowedUserId]);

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
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/review/:deckId" element={<ReviewPage />} />
        <Route path="/browse" element={<BrowsePage />} />
        <Route path="/notetypes" element={<NotetypesPage />} />
        <Route path="/vocabulary" element={<VocabularyPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/dailynotes" element={<DailyNotesPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/characters" element={<CharactersPage />} />
        <Route path="/engine" element={<EnginePage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </div>
  );
}
