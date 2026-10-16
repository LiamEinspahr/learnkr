import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  CACHE_SIZE_UNLIMITED,
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  memoryLruGarbageCollector,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";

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
/* In the browser, Firestore keeps a persistent copy of what it has read (IndexedDB), shared across
tabs. The flashcard service reads from it first and asks the server only for what changed (see
flashcardService), which is what keeps a study session to a handful of reads instead of the whole
collection. Under Node (the emulator tests) there is no IndexedDB, so the cache lives in memory —
with LRU collection rather than the default eager one, which drops every document without a live
listener and would leave the incremental sync nothing to read back. */
export const db = typeof window === "undefined"
  ? initializeFirestore(app, { localCache: memoryLocalCache({ garbageCollector: memoryLruGarbageCollector() }) })
  : initializeBrowserFirestore();

/* A dev-server hot reload can run this module again after Firestore was initialised; the second
initialisation throws, and the existing instance is the right one to reuse. */
function initializeBrowserFirestore() {
  try {
    /* Unlimited: the incremental sync trusts the cache to hold every document it has seen, and
    an evicted document would look deleted. The whole flashcard collection is a few MB. */
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ cacheSizeBytes: CACHE_SIZE_UNLIMITED, tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    return getFirestore(app);
  }
}
/* Flashcard media (images and audio). Requires the Blaze plan; see docs in ARCHITECTURE.md §10. */
export const storage = getStorage(app);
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

  try {
    connectStorageEmulator(storage, "127.0.0.1", 9199);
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
