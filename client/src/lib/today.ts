/** What on the tracker is waiting for the person today. */
import type { ApplicationSummary } from "@shared/applications";

/** Today as yyyy-mm-dd in the person's own time zone. */
export const localToday = () => new Date().toLocaleDateString("en-CA");

export const followUpDue = (a: ApplicationSummary, today = localToday()) =>
  !!a.followUpDate && a.followUpDate <= today && (a.status === "applied" || a.status === "interview");

export type Attention = { app: ApplicationSummary; kind: "follow-up" | "ready" | "draft" };

const ORDER = { "follow-up": 0, ready: 1, draft: 2 };

/** Follow-ups first, then finished packages not yet sent, then unfinished ones. */
export function needsAttention(apps: ApplicationSummary[], today = localToday()): Attention[] {
  return apps
    .flatMap((app): Attention[] => {
      if (followUpDue(app, today)) return [{ app, kind: "follow-up" }];
      if (app.status === "ready" || app.status === "draft") return [{ app, kind: app.status }];
      return [];
    })
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
}
