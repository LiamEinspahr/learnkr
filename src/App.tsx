import { Routes, Route } from "react-router-dom";
import Header from "./components/PrimaryHeader";
import HomePage from "./pages/HomePage";

function App() {
  return (
    <div className="app">
      <Header />

      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </div>
  );
}

export default App;