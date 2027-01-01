/**
 * Sends a pass allows, or the few every account gets free. A send is used only once Gmail accepts the
 * email: tests, failures, cancelled, duplicate and unconfirmed sends use none.
 */
import type { AutomationSettings, QueueItem } from "@shared/automation";
import { getPass, getPlans, isActivePass, sendRoom, type Pass } from "../billing/plans";
import { getPerson, PEOPLE, personFrom, type Person } from "../cloudApply/people";
import * as db from "../db";
import { getStore } from "../store";

const CHARGES = "sendCharges";

export type SendCharge = {
  userId: string;
  itemId: string;
  messageId: string | null;
  tier: string | null;
  at: string;
};

export type Room = {
  /** Applications a day, all ways together. */
  perDay: number;
  /** How many Hexa can still send, by email or cloud form. */
  left: number;
  /** Today's cloud forms and Fast Apply forms, which use up the day too. */
  other: number;
};

const UNLIMITED: Room = { perDay: Number.POSITIVE_INFINITY, left: Number.POSITIVE_INFINITY, other: 0 };

export const NO_SENDS_LEFT = "Your pass has no Auto Apply sends left. Buy another pass to keep going; any you don't use carry over.";
/** Starts the same everywhere: Home offers the passes when it sees it. */
export const NEEDS_PASS = "Your free applications are used. Auto Apply needs a pass to keep going.";

/** What this person's plan allows. Admins, and a free-for-all setting, have no plan limit. */
export async function sendAllowance(userId: string, settings: Pick<AutomationSettings, "requirePaid">, now = new Date()): Promise<Room> {
  const user = await db.getUser(userId);
  if (user?.role === "admin" || !settings.requirePaid) return UNLIMITED;
  const [pass, person] = await Promise.all([getPass(userId), getPerson(userId, now)]);
  const other = person.sentToday + (person.fastToday ?? 0);
  const paid = sendRoom(pass);
  if (paid) return { ...paid, other };
  const { free } = await getPlans();
  return { perDay: free.sendsPerDay, left: Math.max(0, free.sends - person.freeUsed), other };
}

/**
 * Uses one send for an email Gmail accepted. Safe to call twice for the same
 * item: only the first call counts. Returns false for a test or a repeat.
 */
export async function chargeSend(item: QueueItem, messageId: string | null, now: Date): Promise<boolean> {
  if (item.test) return false;
  return getStore().transaction(async tx => {
    const charge = await tx.get<SendCharge>(CHARGES, item.id);
    if (charge) return false;
    const pass = await tx.get<Pass>("subscriptions", item.userId);
    const person = personFrom(await tx.get<Person>(PEOPLE, item.userId), item.userId, now);
    if (!isActivePass(pass)) tx.set(PEOPLE, item.userId, { ...person, freeUsed: person.freeUsed + 1 });
    else if (pass.sends !== undefined) tx.set("subscriptions", item.userId, { ...pass, sent: (pass.sent ?? 0) + 1 });
    tx.set(CHARGES, item.id, {
      userId: item.userId,
      itemId: item.id,
      messageId,
      tier: pass?.tier ?? null,
      at: now.toISOString(),
    } satisfies SendCharge);
    return true;
  });
}
