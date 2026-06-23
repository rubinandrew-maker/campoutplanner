import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// TODO: Replace with your Firebase project config from https://console.firebase.google.com
const firebaseConfig = {
  apiKey: "AIzaSyBuCjj7xAslVyt9IxsHwKvrzgMcf1F4EkQ",
  authDomain: "campoutplanner.firebaseapp.com",
  projectId: "campoutplanner",
  storageBucket: "campoutplanner.firebasestorage.app",
  messagingSenderId: "388580777893",
  appId: "1:388580777893:web:eed20c9ca6e4fb2a7f524c",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
