/** A record of sensitive actions: who did what, to whom, when and why. */
import { randomUUID } from "crypto";
import { pageOf } from "@shared/adminMetrics";
import { getUser } from "../db";
import { getStore } from "../store";

export type AuditEntry = {
  id: string;
  actorId: string;
  action: string;
  targetId: string | null;
  reason: string | null;
  createdAt: Date;
};

export async function writeAudit(input: {
  actorId: string;
  action: string;
  targetId?: string | null;
  reason?: string | null;
}): Promise<void> {
  const entry: AuditEntry = {
    id: randomUUID(),
    actorId: input.actorId,
    action: input.action,
    targetId: input.targetId ?? null,
    reason: input.reason?.slice(0, 500) ?? null,
    createdAt: new Date(),
  };
  await getStore().set("auditLogs", entry.id, entry);
}

export function listAudit(limit = 200): Promise<AuditEntry[]> {
  return getStore().list<AuditEntry>("auditLogs", { orderBy: ["createdAt", "desc"], limit });
}

/** Groups of actions, by how the action's name starts. */
export const AUDIT_GROUPS = {
  refund: ["payment."],
  role: ["user.role."],
  suspend: ["user.suspend", "user.reactivate"],
  pass: ["pass."],
  config: ["config."],
  ai: ["ai."],
  jobs: ["job.", "source."],
  support: ["ticket."],
  account: ["account."],
} as const;
export type AuditGroup = keyof typeof AUDIT_GROUPS;

/** Actions whose target is a person. Other targets are key names, listings or sources. */
const ABOUT_A_PERSON = ["user.", "pass.", "payment.", "ticket.", "account."];
export const AUDIT_LIMIT = 2000;

export async function searchAudit(input: { from?: string; to?: string; group?: AuditGroup; q?: string; page: number }) {
  const read = await getStore().list<AuditEntry>("auditLogs", {
    ...(input.from ? { where: [["createdAt", ">=", new Date(input.from)] as [string, ">=", Date]] } : {}),
    orderBy: ["createdAt", "desc"],
    limit: AUDIT_LIMIT,
  });
  const to = input.to ? Date.parse(input.to) : Infinity;
  const starts = input.group ? AUDIT_GROUPS[input.group] : null;
  const chosen = read.filter(
    entry => entry.createdAt.getTime() <= to && (!starts || starts.some(start => entry.action.startsWith(start)))
  );

  const emails = new Map<string, string | null>();
  const isPerson = (entry: AuditEntry) => ABOUT_A_PERSON.some(start => entry.action.startsWith(start));
  const meet = async (entries: AuditEntry[]) => {
    const ids = new Set(entries.flatMap(e => [e.actorId, ...(e.targetId && isPerson(e) ? [e.targetId] : [])]));
    await Promise.all(
      Array.from(ids).filter(id => !emails.has(id)).map(async id => emails.set(id, (await getUser(id))?.email ?? null))
    );
  };
  const named = (entry: AuditEntry) => ({
    ...entry,
    actor: emails.get(entry.actorId) ?? entry.actorId,
    target: entry.targetId ? (emails.get(entry.targetId) ?? entry.targetId) : null,
  });
  const words = (input.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) await meet(chosen);
  const found = words.length
    ? chosen.filter(entry => {
        const { actor, target } = named(entry);
        const text = `${actor} ${target ?? ""} ${entry.targetId ?? ""} ${entry.action} ${entry.reason ?? ""}`.toLowerCase();
        return words.every(word => text.includes(word));
      })
    : chosen;
  const { rows, ...page } = pageOf(found, input.page, 25);
  await meet(rows);
  return { ...page, capped: read.length >= AUDIT_LIMIT, entries: rows.map(named) };
}
