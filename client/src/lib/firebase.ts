/**
 * Firebase Auth in the browser. The web config is public by design; access is
 * decided by the server, which verifies every ID token.
 */
import type { Auth, User } from "firebase/auth";

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isAuthConfigured = Boolean(config.apiKey && config.projectId);

let loading: Promise<Auth | null> | null = null;

/** Fetches the sign-in library once. Null while prerendering and on builds without Firebase settings. */
export function loadFirebaseAuth(): Promise<Auth | null> {
  if (typeof window === "undefined" || !isAuthConfigured) return Promise.resolve(null);
  loading ??= import("./firebaseSdk")
    .then(({ initializeApp, getAuth, connectAuthEmulator }) => {
      const auth = getAuth(initializeApp(config));
      const emulator = env.VITE_FIREBASE_AUTH_EMULATOR_URL as string | undefined;
      if (env.DEV && emulator) {
        connectAuthEmulator(auth, emulator, { disableWarnings: true });
      }
      return auth;
    })
    .catch(error => {
      // A dropped connection must not leave sign-in broken until a reload.
      loading = null;
      throw error;
    });
  return loading;
}

/** Calls back with the signed-in user now and on every change. */
export function watchAuth(onChange: (user: User | null) => void): void {
  void loadFirebaseAuth()
    .then(async auth => {
      if (!auth) return;
      const { onAuthStateChanged } = await import("./firebaseSdk");
      onAuthStateChanged(auth, onChange);
    })
    .catch(error => console.warn("[Auth] Could not load sign-in:", error));
}

export async function signOutOfFirebase(): Promise<void> {
  const auth = await loadFirebaseAuth();
  if (!auth) return;
  const { signOut } = await import("./firebaseSdk");
  await signOut(auth);
}

/** Sends the signed-in person another link to confirm their email. */
export async function sendConfirmationEmail(): Promise<void> {
  const auth = await loadFirebaseAuth();
  if (!auth?.currentUser) return;
  const { sendEmailVerification } = await import("./firebaseSdk");
  await sendEmailVerification(auth.currentUser);
}

/** Asks for a new token, so the server learns the email has been confirmed. */
export async function refreshConfirmation(): Promise<boolean> {
  const auth = await loadFirebaseAuth();
  if (!auth?.currentUser) return false;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser.emailVerified;
}

/** The current ID token, once Firebase has restored any saved session. */
export async function getIdToken(): Promise<string | null> {
  try {
    const current = await loadFirebaseAuth();
    if (!current) return null;
    await current.authStateReady();
    return (await current.currentUser?.getIdToken()) ?? null;
  } catch (error) {
    console.warn("[Auth] Could not read the sign-in token:", error);
    return null;
  }
}
