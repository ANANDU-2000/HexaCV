/** The send queue and the record of what happened. Both survive restarts. */
import { randomUUID } from "crypto";
import type { ActivityEntry, QueueItem, QueueStatus } from "@shared/automation";
import { hashOf } from "../jobs/normalize";
import { getStore } from "../store";

export const QUEUE = "automationQueue";
const LOG = "automationLog";

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * One item per person, company, role and address, so a reposted or twice-listed
 * job is never mailed again. Test sends are kept apart from real ones.
 */
export const queueId = (userId: string, company: string, title: string, to: string, test: boolean) =>
  `${userId}_${hashOf(squash(company), squash(title), to.toLowerCase(), test ? "test" : "")}`;

/** The same role at the same company, however a source writes the company's name. */
export const roleKey = (item: { company: string; title: string }) =>
  `${squash(item.company.replace(/\b(private|pvt|limited|ltd|llp|llc|inc)\b\.?/gi, ""))}|${squash(item.title)}`;

/** A cancelled item that may be prepared afresh. */
export const reusable = (item: QueueItem) => item.status === "cancelled" && !!item.requeue;

/** Roles that already have an email queued, sent or turned down by the person. */
export const rolesTaken = (items: QueueItem[]) =>
  new Set(items.filter(i => i.status !== "cancelled" || i.byPerson).map(roleKey));

/** No second email to the same address within this long. */
const SAME_ADDRESS_DAYS = 30;

/** Addresses that were mailed lately or are about to be. */
export function recentAddresses(items: QueueItem[], now: Date): Set<string> {
  return new Set(
    items
      .filter(
        i =>
          ["confirm", "scheduled", "sending", "sent", "check"].includes(i.status) &&
          now.getTime() - Date.parse(i.sentAt ?? i.createdAt) < SAME_ADDRESS_DAYS * 86_400_000
      )
      .map(i => i.to.toLowerCase())
  );
}

export const getItem = (id: string) => getStore().get<QueueItem>(QUEUE, id);

export async function listItems(userId: string): Promise<QueueItem[]> {
  const rows = await getStore().list<QueueItem>(QUEUE, { where: [["userId", "==", userId]] });
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const listByStatus = (status: QueueStatus) =>
  getStore().list<QueueItem>(QUEUE, { where: [["status", "==", status]] });

/** False when that job is already queued, sent or cancelled. */
export async function addItem(item: QueueItem): Promise<boolean> {
  return getStore().transaction(async tx => {
    const current = await tx.get<QueueItem>(QUEUE, item.id);
    if (current && !reusable(current)) return false;
    tx.set(QUEUE, item.id, item);
    return true;
  });
}

/** Changes an item only while it is in one of the expected states. */
export async function moveItem(id: string, from: QueueStatus[], patch: Partial<QueueItem>): Promise<QueueItem | null> {
  return getStore().transaction(async tx => {
    const current = await tx.get<QueueItem>(QUEUE, id);
    if (!current || !from.includes(current.status)) return null;
    const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
    tx.set(QUEUE, id, next);
    return next;
  });
}

export const removeItem = (id: string) => getStore().delete(QUEUE, id);

export async function logActivity(userId: string, action: string, detail: string): Promise<void> {
  const id = randomUUID();
  await getStore().set(LOG, id, { id, userId, at: new Date().toISOString(), action, detail: detail.slice(0, 300) });
}

export async function recentActivity(userId: string, limit = 20): Promise<ActivityEntry[]> {
  const rows = await getStore().list<ActivityEntry>(LOG, { where: [["userId", "==", userId]] });
  return rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
