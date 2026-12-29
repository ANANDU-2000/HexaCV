/** What on the tracker is waiting for the person today. */
import type { ApplicationSummary } from "@shared/applications";

/** Today as yyyy-mm-dd in the person's own time zone. */
export const localToday = () => new Date().toLocaleDateString("en-CA");

export const followUpDue = (a: ApplicationSummary, today = localToday()) =>
  !!a.followUpDate && a.followUpDate <= today && (a.status === "applied" || a.status === "interview");

export type Attention = { app: ApplicationSummary; kind: "interview" | "follow-up" | "ready" | "draft" };

export const APPLICATION_VIEWS = [
  { id: "all", label: "All" },
  { id: "submit", label: "To submit" },
  { id: "scheduled", label: "Scheduled" },
  { id: "sent", label: "Sent" },
  { id: "replies", label: "Replies" },
] as const;

export type ApplicationView = (typeof APPLICATION_VIEWS)[number]["id"];

export function inView(a: ApplicationSummary, view: ApplicationView): boolean {
  const scheduled = a.delivery?.status === "scheduled";
  switch (view) {
    case "all":
      return true;
    case "scheduled":
      return scheduled;
    case "submit":
      return !scheduled && (a.status === "draft" || a.status === "ready");
    case "sent":
      return a.status === "applied";
    case "replies":
      return ["replied", "interview", "offer", "rejected"].includes(a.status);
  }
}

/** An interview today or in the next seven days. */
export const interviewSoon = (a: ApplicationSummary, today = localToday()) => {
  if (["offer", "rejected", "withdrawn"].includes(a.status) || !a.interviewAt) return false;
  const days = (Date.parse(a.interviewAt.slice(0, 10)) - Date.parse(today)) / 86_400_000;
  return days >= 0 && days <= 7;
};

const ORDER = { interview: -1, "follow-up": 0, ready: 1, draft: 2 };

/** Follow-ups first, then finished packages not yet sent, then unfinished ones. */
export function needsAttention(apps: ApplicationSummary[], today = localToday()): Attention[] {
  return apps
    .flatMap((app): Attention[] => {
      if (interviewSoon(app, today)) return [{ app, kind: "interview" }];
      if (followUpDue(app, today)) return [{ app, kind: "follow-up" }];
      if (app.status === "ready" || app.status === "draft") return [{ app, kind: app.status }];
      return [];
    })
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
}

const shortDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** What the person does next with one application, or nothing once it is closed. */
export function nextStep(a: ApplicationSummary, today = localToday()): { text: string; due: boolean } | null {
  const step = (text: string, due = false) => ({ text, due });
  if (a.status === "rejected" || a.status === "withdrawn") return null;
  const sending = a.delivery?.status;
  if (sending === "failed" || sending === "check") return step("Check the email that didn't go through", true);
  if (sending === "scheduled") return step("Read the email before it goes");
  switch (a.status) {
    case "draft":
      return step("Finish preparing it");
    case "ready":
      return step("Send it, then mark it applied");
    case "applied":
      if (followUpDue(a, today)) return step("Follow up with them", true);
      return step(a.followUpDate ? `Follow up on ${shortDay(a.followUpDate)}` : "Set a follow-up date");
    case "replied":
      return step("Answer them, and add any interview date");
    case "interview":
      if (!a.interviewAt) return step("Add the interview date");
      if (a.interviewAt.slice(0, 10) < today) return step("Record how the interview went");
      return step(`Prepare for the interview on ${shortDay(a.interviewAt)}`, interviewSoon(a, today));
    case "offer":
      return step("Note the offer details");
  }
}
