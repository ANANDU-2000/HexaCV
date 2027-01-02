/** For tests: the session of someone who has just signed in. */
import type { Session } from "../_core/auth";

export const freshSession = (over: Partial<Session> = {}): Session => ({
  authTime: Math.floor(Date.now() / 1000),
  emailVerified: true,
  isLive: async () => true,
  ...over,
});
