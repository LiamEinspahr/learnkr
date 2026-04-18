import { Routes, Route } from "react-router-dom";
import Header from "./components/primary-header/PrimaryHeader";
import HomePage from "./pages/home-page/HomePage"
import VocabularyPage from "./pages/vocabulary-page/VocabularyPage";
import NotesPage from "./pages/notes-page/NotesPage";
import GraphsPage from "./pages/graphs-page/GraphsPage";
import ResourcesPage from "./pages/resources-page/ResourcesPage";

function App() {
  return (
    <div className="app">
      <Header />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/vocabulary" element={<VocabularyPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/graphs" element={<GraphsPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
      </Routes>
    </div>
  );
}

export default App;