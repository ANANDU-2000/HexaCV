/** Whether each job source is still bringing jobs, and how many take a CV by email. */
import { isSearchSource } from "@shared/jobs";
import type { IndexEntry } from "./jobIndex";
import type { JobSettings, JobSource } from "./sources";

export type SourceState = "failing" | "check" | "ok" | "off";

const HOUR = 3_600_000;
const WEEK = 7 * 24 * HOUR;

function stateOf(source: JobSource, settings: JobSettings, now: Date): { state: SourceState; note: string | null } {
  if (!source.enabled) return { state: "off", note: null };
  if (source.lastStatus === "error") return { state: "failing", note: source.lastError };
  if (source.lastStatus === "skipped") return { state: "check", note: source.lastError };
  if (!source.lastStatus) return { state: "check", note: "Not read yet." };
  // A source with listings still waiting has no lastRunAt until it catches up.
  const last = source.lastRunAt ?? source.lastOkAt;
  const every = isSearchSource(source.type) ? settings.searchIntervalHours : settings.intervalHours;
  const hours = last ? (now.getTime() - Date.parse(last)) / HOUR : 0;
  if (hours > every * 2 + 1) return { state: "check", note: `Not read for ${Math.round(hours)} hours.` };
  if (source.lastStatus === "empty") return { state: "check", note: source.lastError ?? "No jobs found last time." };
  return { state: "ok", note: null };
}

export function sourceHealth(source: JobSource, settings: JobSettings, entries: IndexEntry[], now = new Date()) {
  const mine = entries.filter(e => e.sourceId === source.id && !e.hidden);
  const email = mine.filter(e => e.applyEmail);
  const byEmail = email.filter(e => e.emailBasis === "asked" || e.emailBasis === "official").length;
  return {
    ...stateOf(source, settings, now),
    open: mine.length,
    byEmail,
    needYes: email.length - byEmail,
    newThisWeek: mine.filter(e => now.getTime() - Date.parse(e.firstSeenAt) < WEEK).length,
  };
}
