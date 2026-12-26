/**
 * Make an account an admin:  pnpm admin:grant you@example.com
 * Needs GOOGLE_APPLICATION_CREDENTIALS (a service account key file) in .env.
 */
import "dotenv/config";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseApp } from "../server/_core/firebaseAdmin";
import { setUserRole } from "../server/db";

const email = process.argv[2];
if (!email) {
  console.error("Usage: pnpm admin:grant <email>");
  process.exit(1);
}

const auth = getAuth(getFirebaseApp());
const user = await auth.getUserByEmail(email);
// An unverified address could have been registered by someone else.
if (!user.emailVerified) {
  console.error("That email is not verified. Sign in with Google first.");
  process.exit(1);
}

await auth.setCustomUserClaims(user.uid, { role: "admin" });
await setUserRole(user.uid, "admin"); // also clears an earlier demotion
console.log("Admin granted. Sign out and in again to see it.");
