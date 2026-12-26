/** A record of sensitive actions: who did what, to whom, when and why. */
import { randomUUID } from "crypto";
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
