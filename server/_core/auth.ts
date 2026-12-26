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

export async function authenticateRequest(req: Request): Promise<User | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;

  const decoded = await verify(header.slice("Bearer ".length).trim());
  if (!decoded) return null;

  return syncUser({
    id: decoded.uid,
    email: decoded.email ?? null,
    name: (decoded.name as string | undefined) ?? null,
    loginMethod: decoded.firebase?.sign_in_provider ?? null,
    adminClaim: decoded.role === "admin",
  });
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
