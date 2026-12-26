/** Counts over a person's own tracker. */
import type { ApplicationSummary } from "./applications";

export function applicationStats(apps: ApplicationSummary[], today: string) {
  const sent = apps.filter(a => a.appliedAt || ["applied", "replied", "interview", "offer", "rejected"].includes(a.status));
  const interviewed = sent.filter(a => a.interviewAt || a.status === "interview" || a.status === "offer");
  return {
    total: apps.length,
    sent: sent.length,
    interviews: interviewed.length,
    offers: apps.filter(a => a.status === "offer").length,
    rejected: apps.filter(a => a.status === "rejected").length,
    /** Share of sent applications that reached an interview; null until one is sent. */
    interviewRate: sent.length ? Math.round((interviewed.length / sent.length) * 100) : null,
    upcoming: apps
      .filter(a => !["offer", "rejected", "withdrawn"].includes(a.status) && a.interviewAt && a.interviewAt.slice(0, 10) >= today)
      .sort((a, b) => a.interviewAt!.localeCompare(b.interviewAt!)),
  };
}
