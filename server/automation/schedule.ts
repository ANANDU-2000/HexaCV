/** When each waiting email goes: apart from the others, inside the person's hours. */
import { clock, type AutomationSettings, type QueueItem } from "@shared/automation";
import { ApplicationError } from "../applications/store";
import type { RuleRecord } from "./access";
import { listItems, moveItem } from "./queue";
import { setDelivery } from "./send";
import { sendAllowance } from "./sendCredits";
import { inWindow, nextFreeSlot } from "./time";
import { emailsPerDay } from "./usage";

const MAX_AHEAD_DAYS = 14;

/** Most emails on one day: the lowest of the person's, the admin's, the pass's and a new sender's limit. */
export async function dayLimit(rule: RuleRecord, settings: AutomationSettings, test: boolean, now = new Date()): Promise<number> {
  const own = Math.min(rule.dailyLimit, settings.maxDailyLimit);
  if (test) return own;
  return Math.min(own, emailsPerDay(await listItems(rule.userId), now), (await sendAllowance(rule.userId, settings, now)).perDay);
}

/** Times already spoken for: what is waiting, and what went lately. */
export const takenTimes = (items: QueueItem[], test: boolean, except?: string): Date[] =>
  items
    .filter(i => i.id !== except && i.test === test && ["scheduled", "sending", "sent", "check"].includes(i.status))
    .map(i => new Date(i.sentAt ?? i.scheduledAt));

export async function freeSlot(rule: RuleRecord, settings: AutomationSettings, item: QueueItem, from: Date): Promise<string> {
  const taken = takenTimes(await listItems(rule.userId), item.test, item.id);
  return nextFreeSlot(from, rule, taken, Math.max(1, await dayLimit(rule, settings, item.test))).toISOString();
}

/** After the hours or the daily limit change, gives what Auto Apply has waiting new times in the same order. */
export async function replan(rule: RuleRecord, settings: AutomationSettings, now: Date): Promise<number> {
  const items = await listItems(rule.userId);
  const mine = items.filter(i => i.status === "scheduled" && !i.manual).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const taken = new Map([true, false].map(test => [test, takenTimes(items.filter(i => !mine.includes(i)), test)]));
  let moved = 0;
  for (const item of mine) {
    // The time to look it over and cancel is never cut short.
    const from = new Date(Math.max(now.getTime(), Date.parse(item.createdAt) + settings.delayMinutes * 60_000));
    const at = nextFreeSlot(from, rule, taken.get(item.test)!, Math.max(1, await dayLimit(rule, settings, item.test)));
    taken.get(item.test)!.push(at);
    if (at.toISOString() !== item.scheduledAt && (await moveItem(item.id, ["scheduled"], { scheduledAt: at.toISOString() }))) moved++;
  }
  return moved;
}

/** Moves one waiting email to a time the person picked. */
export async function reschedule(item: QueueItem, rule: RuleRecord, at: Date, now: Date): Promise<QueueItem> {
  const refuse = (message: string): never => {
    throw new ApplicationError("PRECONDITION_FAILED", message);
  };
  if (at.getTime() < now.getTime() + 60_000) refuse("Choose a time later than now.");
  if (at.getTime() > now.getTime() + MAX_AHEAD_DAYS * 86_400_000) refuse(`Choose a time within ${MAX_AHEAD_DAYS} days.`);
  if (!item.manual && !inWindow(at, rule)) {
    refuse(`Auto Apply sends from ${clock(rule.startTime)} to ${clock(rule.endTime)}. Pick a time in those hours, or change them.`);
  }
  const moved = await moveItem(item.id, ["scheduled"], { scheduledAt: at.toISOString() });
  if (!moved) return refuse("Only a waiting email can be moved.");
  await setDelivery(moved, "scheduled");
  return moved;
}
