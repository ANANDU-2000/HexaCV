/**
 * Who has connected which inbox. Connecting takes two signed-in steps: Google
 * sends the browser back with a one-time ticket, and only the person who started
 * can turn that ticket into a connection. So a link sent to someone else can't
 * attach their Gmail to your account, or yours to theirs.
 */
import { randomBytes } from "node:crypto";
import { getStore } from "../store";
import { accessToken, consentUrl, exchangeCode, GmailError, oauthConfig, revoke, sendMail, type GmailDeps } from "./client";
import { encryptionKey, open, seal } from "./crypto";
import type { Mail } from "./mime";

const STATES = "gmailStates";
const PENDING = "gmailPending";
const CONNECTIONS = "gmailConnections";
const TEN_MINUTES = 10 * 60_000;

export type GmailConnection = {
  userId: string;
  email: string;
  token: string;
  status: "connected" | "expired";
  connectedAt: string;
};

export const gmailAvailable = () => !!oauthConfig() && !!encryptionKey();

const oneTime = () => randomBytes(24).toString("base64url");

/** Our own pages that may ask for Gmail, and get the person back afterwards. */
const RETURN_PATH = /^\/(auto-apply|onboarding|applications\/[A-Za-z0-9_-]{1,200})$/;

export async function returnPath(state: unknown): Promise<string> {
  const found =
    typeof state === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(state)
      ? await getStore().get<{ returnTo?: string }>(STATES, state)
      : null;
  return found?.returnTo && RETURN_PATH.test(found.returnTo) ? found.returnTo : "/auto-apply";
}

export async function startConnect(userId: string, returnTo?: string): Promise<string> {
  const state = oneTime();
  const url = consentUrl(state);
  // The id is kept in the record so account deletion can find it.
  await getStore().set(STATES, state, { id: state, userId, returnTo: returnTo ?? null, expiresAt: Date.now() + TEN_MINUTES });
  return url;
}

async function takeOnce<T extends { expiresAt: number }>(collection: string, id: string): Promise<T | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(id)) return null;
  const store = getStore();
  const found = await store.get<T>(collection, id);
  if (found) await store.delete(collection, id);
  return found && found.expiresAt > Date.now() ? found : null;
}

/** Google's redirect. Returns a ticket the signed-in page must then claim. */
export async function receiveCallback(state: string, code: string, deps?: GmailDeps): Promise<string> {
  const started = await takeOnce<{ userId: string; expiresAt: number }>(STATES, state);
  if (!started) throw new GmailError("refused", "That sign-in took too long. Start again.");
  const { refreshToken, email } = await exchangeCode(code, deps);
  const ticket = oneTime();
  await getStore().set(PENDING, ticket, {
    id: ticket,
    userId: started.userId,
    email,
    token: seal(refreshToken, started.userId),
    expiresAt: Date.now() + TEN_MINUTES,
  });
  return ticket;
}

export async function finishConnect(userId: string, ticket: string): Promise<{ email: string }> {
  const pending = await takeOnce<{ userId: string; email: string; token: string; expiresAt: number }>(PENDING, ticket);
  if (!pending || pending.userId !== userId) {
    throw new GmailError("refused", "That sign-in didn't match this account. Start again.");
  }
  await getStore().set(CONNECTIONS, userId, {
    userId,
    email: pending.email,
    token: pending.token,
    status: "connected",
    connectedAt: new Date().toISOString(),
  } satisfies GmailConnection);
  return { email: pending.email };
}

export const getConnection = (userId: string) => getStore().get<GmailConnection>(CONNECTIONS, userId);

export async function connectionStatus(userId: string) {
  const found = await getConnection(userId);
  return {
    available: gmailAvailable(),
    status: found?.status ?? ("none" as const),
    email: found?.email ?? null,
    connectedAt: found?.connectedAt ?? null,
  };
}

async function markExpired(userId: string) {
  const found = await getConnection(userId);
  if (found) await getStore().set(CONNECTIONS, userId, { ...found, status: "expired" });
}

/** A short-lived key to the person's inbox, for sending only. */
export async function openSender(userId: string, deps?: GmailDeps) {
  const found = await getConnection(userId);
  if (!found || found.status !== "connected") throw new GmailError("auth", "Connect Gmail first.");
  let access: string;
  try {
    access = await accessToken(open(found.token, userId), deps);
  } catch (error) {
    if (error instanceof GmailError && error.kind === "auth") await markExpired(userId);
    throw error;
  }
  return {
    email: found.email,
    async send(mail: Omit<Mail, "from">) {
      try {
        return await sendMail(access, { ...mail, from: found.email }, deps);
      } catch (error) {
        if (error instanceof GmailError && error.kind === "auth") await markExpired(userId);
        throw error;
      }
    },
  };
}

export async function disconnect(userId: string, deps?: GmailDeps): Promise<void> {
  const found = await getConnection(userId);
  if (!found) return;
  try {
    await revoke(open(found.token, userId), deps);
  } catch (error) {
    console.warn("[gmail] revoke failed:", (error as Error).message);
  }
  await getStore().delete(CONNECTIONS, userId);
}
