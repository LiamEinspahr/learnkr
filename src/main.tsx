import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import "./global.css";
import { restoreCachedUiSettings } from "./settings/uiSettingsSync";

// Paint this device's last-known theme before sign-in; Firestore's copy replaces it once loaded.
restoreCachedUiSettings();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);