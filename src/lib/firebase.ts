import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const firebaseConfig = {

  apiKey: "AIzaSyANvcciAuX9rh6jBy-2-87wq6YspLGCDxg",

  authDomain: "learnkr-3f4f5.firebaseapp.com",

  projectId: "learnkr-3f4f5",

  storageBucket: "learnkr-3f4f5.firebasestorage.app",

  messagingSenderId: "731471672927",

  appId: "1:731471672927:web:4e8fe8e23af80dca724dea"

};


const productionHostnames = new Set([
  "learnkr-3f4f5.web.app",
  "learnkr-3f4f5.firebaseapp.com",
]);
const currentHostname = typeof window === "undefined" ? "" : window.location.hostname;
const isProductionHostingBrowser = productionHostnames.has(currentHostname);
const shouldUseFirebaseEmulators = !isProductionHostingBrowser;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

if (shouldUseFirebaseEmulators) {
  connectLocalFirebaseEmulators();
}

function connectLocalFirebaseEmulators() {
  try {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  } catch (error) {
    ignoreAlreadyConnectedError(error);
  }

  try {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  } catch (error) {
    ignoreAlreadyConnectedError(error);
  }
}

function ignoreAlreadyConnectedError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (!message.toLowerCase().includes("already")) {
    throw error;
  }
}
