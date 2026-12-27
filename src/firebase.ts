import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Initialize Firestore with specific database ID
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Authentication helper functions
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Google login error: ", error);
    throw error;
  }
};

export const signInWithEmail = async (email: string, password: string) => {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
};

export const registerWithEmail = async (name: string, email: string, password: string) => {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const trimmedName = name.trim();
  if (trimmedName) {
    await updateProfile(result.user, { displayName: trimmedName.slice(0, 60) });
  }
  return result.user;
};

export const sendPasswordReset = async (email: string) => {
  await sendPasswordResetEmail(auth, email.trim());
};

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout error: ", error);
    throw error;
  }
};

export function formatFirebaseAuthError(error: unknown): string {
  const code = String((error as { code?: string })?.code || "");
  switch (code) {
    case "auth/operation-not-allowed":
      return "Email va parol bilan kirish hali yoqilmagan. Hozircha Google yoki Telegram orqali kiring (admin Firebase konsolida Email/Password usulini yoqishi kerak).";
    case "auth/invalid-email":
      return "Email manzili noto‘g‘ri formatda kiritildi.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email yoki parol noto‘g‘ri.";
    case "auth/email-already-in-use":
      return "Bu email bilan akkaunt allaqachon ochilgan. Kirish sahifasidan kiring.";
    case "auth/weak-password":
      return "Parol kamida 6 ta belgidan iborat bo‘lishi kerak.";
    case "auth/too-many-requests":
      return "Juda ko‘p urinish bo‘ldi. Biroz kutib qayta urinib ko‘ring.";
    case "auth/popup-closed-by-user":
      return "Kirish oynasi yopildi. Qayta urinib ko‘ring.";
    case "auth/popup-blocked":
      return "Brauzer oynani blokladi. Ruxsat berib qayta urinib ko‘ring.";
    case "auth/network-request-failed":
      return "Internet bilan ulanishda xatolik. Tarmoqni tekshiring.";
    default:
      return "Kirishda xatolik yuz berdi. Qayta urinib ko‘ring.";
  }
}

export default app;
