/** Listings an admin removed. Kept apart from the index, which every refresh rewrites. */
import { getStore } from "../store";

export async function getBlockedJobs(): Promise<Set<string>> {
  const doc = await getStore().get<{ ids: string[] }>("config", "blockedJobs");
  return new Set(doc?.ids ?? []);
}

async function change(apply: (ids: Set<string>) => void): Promise<void> {
  await getStore().transaction(async tx => {
    const doc = await tx.get<{ ids: string[] }>("config", "blockedJobs");
    const ids = new Set(doc?.ids ?? []);
    apply(ids);
    tx.set("config", "blockedJobs", { ids: Array.from(ids).slice(-5000) });
  });
  const { clearIndexCache } = await import("./jobIndex");
  clearIndexCache();
}

export const blockJob = (id: string) => change(ids => void ids.add(id));
export const unblockJob = (id: string) => change(ids => void ids.delete(id));
