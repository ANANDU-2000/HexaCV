/**
 * What outlives a deleted account, so deleting and signing up again changes
 * nothing: a suspension, and the free allowance already used. The email is kept
 * only as a hash, and only when there is something to hold.
 */
import { createHash } from "node:crypto";
import { PEOPLE, type Person } from "../cloudApply/people";
import { freeMonth } from "../credits";
import { getStore } from "../store";

const REMOVED = "deletedEmails";

type Removed = { suspended: boolean; month: string; used: number; freeSends: number };

const keyFor = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

export async function rememberDeleted(userId: string): Promise<void> {
  const store = getStore();
  const user = await store.get<{ email?: string | null; suspended?: boolean }>("users", userId);
  if (!user?.email) return;
  const month = freeMonth(userId);
  const [usage, person] = await Promise.all([
    store.get<{ used: number }>("usage", month.id),
    store.get<Person>(PEOPLE, userId),
  ]);
  const removed: Removed = {
    suspended: Boolean(user.suspended),
    month: month.month,
    used: usage?.used ?? 0,
    freeSends: person?.freeUsed ?? 0,
  };
  const key = keyFor(user.email);
  if (removed.suspended || removed.used || removed.freeSends) await store.set(REMOVED, key, removed);
  // Nothing left to hold, so an older record, such as a lifted suspension, goes.
  else await store.delete(REMOVED, key);
}

/** Puts what was held onto a new account with the same email. */
export async function restoreDeleted(userId: string, email: string): Promise<{ suspended: boolean }> {
  const store = getStore();
  const held = await store.get<Removed>(REMOVED, keyFor(email));
  if (!held) return { suspended: false };
  const month = freeMonth(userId);
  if (held.month === month.month && held.used) await store.set("usage", month.id, { used: held.used });
  if (held.freeSends) await store.set(PEOPLE, userId, { userId, consentAt: null, answers: [], freeUsed: held.freeSends, day: "", runsToday: 0, sentToday: 0 });
  return { suspended: held.suspended };
}
