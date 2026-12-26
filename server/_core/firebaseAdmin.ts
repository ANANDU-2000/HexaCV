import { getApps, initializeApp, type App } from "firebase-admin/app";

/** With the emulator variable set, the Admin SDK accepts unsigned tokens. */
export function assertNoEmulatorInProduction(
  env: Record<string, string | undefined> = process.env
): void {
  if (env.NODE_ENV === "production" && env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("The Firebase Auth emulator is not allowed in production");
  }
}

/**
 * One Admin SDK app. On Google hosting the credentials come from the runtime.
 * Verifying ID tokens needs only the project id; Firestore and custom claims
 * also need credentials (GOOGLE_APPLICATION_CREDENTIALS elsewhere).
 */
export function getFirebaseApp(): App {
  assertNoEmulatorInProduction();
  return (
    getApps()[0] ??
    initializeApp({
      projectId:
        process.env.FIREBASE_PROJECT_ID ||
        process.env.VITE_FIREBASE_PROJECT_ID ||
        process.env.GCLOUD_PROJECT,
    })
  );
}
