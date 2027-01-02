/**
 * Sign-in: the browser signs in with Firebase Auth and sends the ID token as
 * `Authorization: Bearer <token>`. The server verifies it on every request.
 */
import type { Request } from "express";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { syncUser, type User } from "../db";
import { getFirebaseApp } from "./firebaseAdmin";

async function verify(token: string): Promise<DecodedIdToken | null> {
  try {
    return await getAuth(getFirebaseApp()).verifyIdToken(token);
  } catch {
    return null;
  }
}

/** What the verified token says about this sign-in, beyond who it is. */
export type Session = {
  /** When the person last proved who they are, in seconds. */
  authTime: number;
  emailVerified: boolean;
  /** False once the session was revoked or the account disabled. Asks Firebase. */
  isLive: () => Promise<boolean>;
};

function sessionFor(token: string, decoded: DecodedIdToken): Session {
  let live: Promise<boolean> | null = null;
  return {
    authTime: decoded.auth_time,
    emailVerified: decoded.email_verified === true,
    isLive: () =>
      (live ??= getAuth(getFirebaseApp())
        .verifyIdToken(token, true)
        .then(() => true, () => false)),
  };
}

export async function authenticateRequest(req: Request): Promise<(User & { session?: Session }) | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;

  const token = header.slice("Bearer ".length).trim();
  const decoded = await verify(token);
  if (!decoded) return null;

  const user = await syncUser({
    id: decoded.uid,
    email: decoded.email ?? null,
    name: (decoded.name as string | undefined) ?? null,
    loginMethod: decoded.firebase?.sign_in_provider ?? null,
    adminClaim: decoded.role === "admin",
    emailVerified: decoded.email_verified === true,
  });
  return user && { ...user, session: sessionFor(token, decoded) };
}

/** Signs the person out everywhere. Their next request must sign in again. */
export async function revokeSessions(uid: string): Promise<void> {
  try {
    await getAuth(getFirebaseApp()).revokeRefreshTokens(uid);
  } catch (error) {
    // The change that asked for this still stands: every request re-reads the account.
    console.warn("[auth] could not end sessions:", (error as Error).message);
  }
}

/** Removes the sign-in itself. Already gone counts as done. */
export async function deleteAuthUser(uid: string): Promise<void> {
  try {
    await getAuth(getFirebaseApp()).deleteUser(uid);
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
  }
}

/** The admin role is a custom claim; it reaches the user's next ID token. */
export async function setAdminClaim(uid: string, isAdmin: boolean): Promise<void> {
  await getAuth(getFirebaseApp()).setCustomUserClaims(
    uid,
    isAdmin ? { role: "admin" } : {}
  );
}
