/** How sending went, for the admin. Counts and reasons only: no address or message. */
import type { QueueItem, QueueStatus } from "@shared/automation";
import { getStore } from "../store";
import { listByStatus, QUEUE } from "./queue";

const DAY = 86_400_000;

/** A mail error can quote the recipient, which an admin has no need to see. */
export const withoutAddresses = (text: string) => text.replace(/[^\s<>()"',;:]+@[^\s<>()"',;:]+/g, "(address)");

export async function sendReport(days: number, now = new Date()) {
  const since = new Date(now.getTime() - days * DAY).toISOString();
  const count = async (status: QueueStatus) => (await listByStatus(status)).length;
  // Every outcome changes updatedAt, so one range filter finds them all.
  const [rows, scheduled, sending, asking] = await Promise.all([
    getStore().list<QueueItem>(QUEUE, { where: [["updatedAt", ">=", since]] }),
    count("scheduled"),
    count("sending"),
    count("confirm"),
  ]);
  const inRange = (value: string | null | undefined) => !!value && value >= since;
  const real = rows.filter(i => !i.test);
  const accepted = real.filter(i => i.status === "sent" && inRange(i.sentAt));
  const tests = rows.filter(i => i.test);

  const reasons = new Map<string, number>();
  for (const item of rows) {
    if (item.status !== "failed" && item.status !== "check") continue;
    const reason = withoutAddresses(item.error || "No reason recorded").slice(0, 200);
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }

  return {
    days,
    accepted: accepted.length,
    people: new Set(accepted.map(i => i.userId)).size,
    failed: real.filter(i => i.status === "failed").length,
    unsure: real.filter(i => i.status === "check").length,
    bounced: real.filter(i => inRange(i.bouncedAt)).length,
    test: {
      accepted: tests.filter(i => i.status === "sent" && inRange(i.sentAt)).length,
      failed: tests.filter(i => i.status === "failed" || i.status === "check").length,
    },
    waiting: scheduled + sending,
    asking,
    reasons: Array.from(reasons, ([reason, n]) => ({ reason, count: n })).sort((a, b) => b.count - a.count).slice(0, 8),
  };
}
