/**
 * Turns away a repeat of a paid request while the first is still running, so a
 * double click or an impatient retry can't be charged twice.
 */
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { getStore } from "../store";

/** Longer than the function's own 120s limit, so a run that died frees itself. */
const HOLD_MS = 3 * 60_000;

export async function onceAtATime<T>(key: unknown[], work: () => Promise<T>): Promise<T> {
  const id = `once_${createHash("sha256").update(JSON.stringify(key)).digest("hex")}`;
  const store = getStore();
  const free = await store.transaction(async tx => {
    const lock = await tx.get<{ until: number }>("locks", id);
    if (lock && lock.until > Date.now()) return false;
    tx.set("locks", id, { until: Date.now() + HOLD_MS });
    return true;
  });
  if (!free) throw new TRPCError({ code: "CONFLICT", message: "This is already running. Please wait for it to finish." });
  try {
    return await work();
  } finally {
    await store.delete("locks", id);
  }
}
