/** How many emails count against today's and this week's limits, and how fast a new sender may go. */
import type { QueueItem } from "@shared/automation";
import { localParts } from "./time";

/** Sent, being sent, or possibly sent: all use up the allowance. */
const attempted = (item: QueueItem) => ["sent", "sending", "check"].includes(item.status);

/**
 * Emails a day while a Gmail account is new to this: 5 in the first week, 10 in
 * the second, then 20. A sudden burst is what gets an account marked as spam.
 */
export function emailsPerDay(items: QueueItem[], now: Date): number {
  const sent = items.filter(i => !i.test && i.sentAt).map(i => Date.parse(i.sentAt!));
  const days = sent.length ? (now.getTime() - Math.min(...sent)) / 86_400_000 : 0;
  return days < 7 ? 5 : days < 14 ? 10 : 20;
}

export function usage(items: QueueItem[], now: Date, timezone: string) {
  const today = localParts(now, timezone).day;
  const times = items.filter(attempted).map(i => new Date(i.sentAt ?? i.claimedAt ?? i.createdAt));
  return {
    today: times.filter(t => localParts(t, timezone).day === today).length,
    week: times.filter(t => now.getTime() - t.getTime() < 7 * 86_400_000).length,
    month: times.filter(t => now.getTime() - t.getTime() < 30 * 86_400_000).length,
    waiting: items.filter(i => i.status === "scheduled").length,
  };
}
