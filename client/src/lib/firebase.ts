/**
 * Firebase Auth in the browser. The web config is public by design; access is
 * decided by the server, which verifies every ID token.
 */
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isAuthConfigured = Boolean(config.apiKey && config.projectId);

let auth: Auth | null = null;

/** Null while prerendering and on builds without Firebase settings. */
export function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined" || !isAuthConfigured) return null;
  if (!auth) {
    auth = getAuth(initializeApp(config));
    const emulator = env.VITE_FIREBASE_AUTH_EMULATOR_URL as string | undefined;
    if (env.DEV && emulator) {
      connectAuthEmulator(auth, emulator, { disableWarnings: true });
    }
  }
  return auth;
}

/** The current ID token, once Firebase has restored any saved session. */
export async function getIdToken(): Promise<string | null> {
  const current = getFirebaseAuth();
  if (!current) return null;
  try {
    await current.authStateReady();
    return (await current.currentUser?.getIdToken()) ?? null;
  } catch (error) {
    console.warn("[Auth] Could not read the sign-in token:", error);
    return null;
  }
}
