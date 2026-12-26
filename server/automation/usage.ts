/** How many emails count against today's and this week's limits. */
import type { QueueItem } from "@shared/automation";
import { localParts } from "./time";

/** Sent, being sent, or possibly sent: all use up the allowance. */
const attempted = (item: QueueItem) => ["sent", "sending", "check"].includes(item.status);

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
