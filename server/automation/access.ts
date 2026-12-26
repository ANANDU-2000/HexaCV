/** Who may use Auto Apply, and who is using it. */
import { randomUUID } from "crypto";
import { DEFAULT_RULE, type AutomationRule, type AutomationSettings } from "@shared/automation";
import { isEffectivelyPaid } from "../billing/plans";
import * as db from "../db";
import { getStore } from "../store";

const RULES = "automationRules";

export type RuleRecord = AutomationRule & { userId: string; lastPreparedAt: string | null; id?: string };

export async function getRule(userId: string): Promise<RuleRecord> {
  const saved = await getStore().get<RuleRecord>(RULES, userId);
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
  return isEffectivelyPaid(await db.getSubscription(userId));
}

export const newId = () => randomUUID();
