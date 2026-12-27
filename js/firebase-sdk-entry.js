// Tree-shaken browser bundle entrypoint for Firebase Web SDK (Auth + Firestore).
export { initializeApp } from "firebase/app";
export {
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
export {
  getFirestore,
  doc,
  collection,
  query,
  where,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  onSnapshot
} from "firebase/firestore";
