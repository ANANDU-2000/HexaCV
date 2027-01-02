import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { loadAiPause } from "../apiKeyManager";
import * as db from "../db";
import type { User } from "../db";
import { authenticateRequest, type Session } from "./auth";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
  /** Present with a user from a real request. Sensitive routes refuse without it. */
  session?: Session;
};

const GUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const GUEST_WRITE_INTERVAL_MS = 60 * 60 * 1000;
const guestWrites = new Map<string, number>();

/** At most one write an hour per guest session, to keep database costs flat. */
function trackGuest(req: TrpcContext["req"]): void {
  const sessionId = req.headers["x-guest-session-id"];
  const deviceUid = req.headers["x-device-uid"];
  if (typeof sessionId !== "string" || !GUEST_ID.test(sessionId)) return;
  if (typeof deviceUid !== "string" || !GUEST_ID.test(deviceUid)) return;

  const now = Date.now();
  if (now - (guestWrites.get(sessionId) ?? 0) < GUEST_WRITE_INTERVAL_MS) return;
  if (guestWrites.size > 10_000) guestWrites.clear();
  guestWrites.set(sessionId, now);

  db.trackGuestSession(sessionId, deviceUid).catch(err => {
    console.error("[Context] Failed to track guest session:", err);
  });
}

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;
  let session: Session | undefined;

  try {
    const signedIn = await authenticateRequest(opts.req);
    if (signedIn) {
      const { session: own, ...rest } = signedIn;
      user = rest;
      session = own;
    }
  } catch (error) {
    // A valid token with an unreachable database lands here; keep it visible.
    console.error("[Context] Could not load the signed-in user:", error);
  }

  if (!user) trackGuest(opts.req);
  await loadAiPause().catch(error => console.warn("[Context] Could not read the AI switch:", error));

  return { req: opts.req, res: opts.res, user, session };
}
