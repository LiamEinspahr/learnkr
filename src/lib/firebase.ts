import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {

  apiKey: "AIzaSyANvcciAuX9rh6jBy-2-87wq6YspLGCDxg",

  authDomain: "learnkr-3f4f5.firebaseapp.com",

  projectId: "learnkr-3f4f5",

  storageBucket: "learnkr-3f4f5.firebasestorage.app",

  messagingSenderId: "731471672927",

  appId: "1:731471672927:web:4e8fe8e23af80dca724dea"

};


const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();