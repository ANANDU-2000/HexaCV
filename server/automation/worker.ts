/**
 * One run of the scheduler. It is safe to run late, twice or alongside another:
 * everything it needs is in the database, and each email is claimed before it goes.
 */
import { loadRuntimeConfig } from "../config/runtimeConfig";
import type { GmailDeps } from "../gmail/client";
import { getStore } from "../store";
import { activeRules } from "./access";
import { livePrepare, prepareFor, type PrepareDeps } from "./prepare";
import { dropStale, recoverStale, sendDue } from "./send";
import { getSettings } from "./settings";

const LOCK_MS = 8 * 60_000;
/** Each new email needs AI calls, so a run prepares only a few. */
const PREPARE_PER_RUN = 6;

export type WorkerDeps = { now?: Date; prepare?: PrepareDeps; gmail?: GmailDeps };

async function takeLock(now: Date): Promise<boolean> {
  return getStore().transaction(async tx => {
    const lock = await tx.get<{ until: number }>("locks", "automation");
    if (lock && lock.until > now.getTime()) return false;
    tx.set("locks", "automation", { until: now.getTime() + LOCK_MS });
    return true;
  });
}

export async function runAutomation({ now = new Date(), prepare = livePrepare, gmail }: WorkerDeps = {}) {
  // Scheduled runs don't pass through the web app, which is what loads keys saved in Admin.
  await loadRuntimeConfig();
  if (!(await takeLock(now))) return null;
  try {
    await recoverStale(now);
    await dropStale(now);
    const settings = await getSettings();
    // Send first: preparing is slow and must not hold up what is already due.
    const sent = await sendDue(settings, now, gmail);
    let prepared = 0;
    const waiting = (await activeRules()).sort((a, b) => (a.lastPreparedAt ?? "").localeCompare(b.lastPreparedAt ?? ""));
    for (const rule of waiting) {
      if (prepared >= PREPARE_PER_RUN || !settings.enabled) break;
      try {
        prepared += await prepareFor(rule.userId, settings, now, prepare, PREPARE_PER_RUN - prepared);
      } catch (error) {
        console.error("[automation] preparing failed:", (error as Error).message);
      }
    }
    return { sent, prepared };
  } finally {
    await getStore().set("locks", "automation", { until: 0 });
  }
}
