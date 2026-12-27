/**
 * Auto Apply sends a pass allows. A send is used only once Gmail accepts the
 * email: tests, failures, cancelled, duplicate and unconfirmed sends use none.
 */
import type { AutomationSettings, QueueItem } from "@shared/automation";
import { getPass, sendRoom, type Pass } from "../billing/plans";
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

export type Room = { perDay: number; left: number };

const UNLIMITED: Room = { perDay: Number.POSITIVE_INFINITY, left: Number.POSITIVE_INFINITY };

export const NO_SENDS_LEFT = "Your pass has no Auto Apply sends left. Buy another pass to keep going; any you don't use carry over.";

/** How many more real emails this person's plan allows. Admins, and a free-for-all setting, have no plan limit. */
export async function sendAllowance(userId: string, settings: AutomationSettings): Promise<Room> {
  const user = await db.getUser(userId);
  if (user?.role === "admin" || !settings.requirePaid) return UNLIMITED;
  return sendRoom(await getPass(userId)) ?? { perDay: 0, left: 0 };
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
    if (pass && pass.sends !== undefined) {
      tx.set("subscriptions", item.userId, { ...pass, sent: (pass.sent ?? 0) + 1 });
    }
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
