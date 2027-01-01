/** Who may use Auto Apply, and who is using it. */
import { randomUUID } from "crypto";
import { DEFAULT_RULE, type AutomationRule, type AutomationSettings } from "@shared/automation";
import { isEffectivelyPaid } from "../billing/plans";
import * as db from "../db";
import { getStore } from "../store";
import { sendAllowance } from "./sendCredits";

const RULES = "automationRules";

export type RuleRecord = AutomationRule & { userId: string; lastPreparedAt: string | null; id?: string };

export async function getRule(userId: string): Promise<RuleRecord> {
  const saved = await getStore().get<RuleRecord>(RULES, userId);
  // The old starting value, kept for them before plans allowed more. Their own daily limit still holds.
  if (saved?.monthlyLimit === 200 && saved.updatedAt < "2027-01-03") saved.monthlyLimit = DEFAULT_RULE.monthlyLimit;
  return { ...DEFAULT_RULE, lastPreparedAt: null, ...saved, userId };
}

export async function patchRule(userId: string, patch: Partial<RuleRecord>): Promise<RuleRecord> {
  const next = { ...(await getRule(userId)), ...patch, userId, updatedAt: new Date().toISOString() };
  await getStore().set(RULES, userId, next);
  return next;
}

export const activeRules = () => getStore().list<RuleRecord>(RULES, { where: [["status", "==", "active"]] });

export async function planAllows(userId: string, settings: AutomationSettings): Promise<boolean> {
  const user = await db.getUser(userId);
  if (user?.suspended) return false;
  if (!settings.requirePaid || user?.role === "admin") return true;
  // Without a pass, while some of the free ones are left.
  return isEffectivelyPaid(await db.getSubscription(userId)) || (await sendAllowance(userId, settings)).left > 0;
}

/** Follow-ups use up no send, so they come with a pass only. */
export const hasPass = async (userId: string, settings: AutomationSettings): Promise<boolean> =>
  (await planAllows(userId, settings)) &&
  (!settings.requirePaid || (await db.getUser(userId))?.role === "admin" || isEffectivelyPaid(await db.getSubscription(userId)));

export const newId = () => randomUUID();
