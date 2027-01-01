/**
 * The Firebase calls needed on every page. Only lib/firebase.ts imports this, and
 * only with import(), so the library stays out of the first download.
 */
export { initializeApp } from "firebase/app";
export { connectAuthEmulator, getAuth, onAuthStateChanged, signOut } from "firebase/auth";
