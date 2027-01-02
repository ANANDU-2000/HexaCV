/** The words at the top of Home, and how its times read. */
import type { Step } from "@/lib/desk";

export const timeOf = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone });

const day = (at: Date, timeZone: string) => at.toLocaleDateString("en-CA", { timeZone });

/** Just the time today, with the day in front otherwise. */
export function dayAndTime(iso: string, timeZone: string, now: Date): string {
  const at = new Date(iso);
  const time = timeOf(iso, timeZone);
  return day(at, timeZone) === day(now, timeZone) ? time : `${at.toLocaleDateString("en-IN", { weekday: "short", timeZone })} ${time}`;
}

/** How the wait for the next email reads: running digits inside an hour, words beyond it. */
export function countdown(iso: string, now: Date, timeZone: string): { big: string; kind: "due" | "left" | "date" } {
  const seconds = Math.ceil((Date.parse(iso) - now.getTime()) / 1000);
  if (seconds <= 0) return { big: "Any moment", kind: "due" };
  const two = (n: number) => String(n).padStart(2, "0");
  if (seconds < 3600) return { big: `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`, kind: "left" };
  const minutes = Math.floor(seconds / 60);
  if (minutes < 12 * 60) return { big: `${Math.floor(minutes / 60)} h ${minutes % 60} min`, kind: "left" };
  return { big: dayAndTime(iso, timeZone, now), kind: "date" };
}

/** A company as people say it, without the legal ending. */
export const shortCompany = (name: string) =>
  name.replace(/[\s,(]*\b(private|pvt)?\.?\s*(limited|ltd|llp|llc|inc)\b\.?\)?\s*$/i, "").trim() || name;

/** The first part of a listing's place: "Infopark Kochi Phase 1, Kerala, India" reads "Infopark Kochi". */
export const shortPlace = (place: string | null) => place?.split(",")[0].replace(/\s+phase\s+\w+$/i, "").trim() || null;

/** The first words on Home. The new year is greeted for its first two weeks. */
export function greeting(name: string, now: Date): string {
  const newYear = now.getMonth() === 0 && now.getDate() <= 14;
  const hello = newYear ? `Hello ${now.getFullYear()}` : "Hi";
  return name ? `${hello}, ${name}` : newYear ? hello : "Home";
}

/** A row's time and the day it belongs to, on two lines. */
export function whenParts(iso: string, timeZone: string, now: Date): [time: string, day: string] {
  const at = new Date(iso);
  const gap = Math.round((Date.parse(day(at, timeZone)) - Date.parse(day(now, timeZone))) / 86_400_000);
  const near = { [-1]: "Yesterday", 0: "Today", 1: "Tomorrow" }[gap];
  const name = Math.abs(gap) < 7 ? at.toLocaleDateString("en-IN", { weekday: "short", timeZone }) : at.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone });
  return [timeOf(iso, timeZone), near ?? name];
}

/**
 * What Hexa is doing right now, for the email that is next. An email in the line
 * is already written, so a step is ticked only when it has really happened.
 */
export function liveSteps({ fits, stage, test, resting }: {
  fits: number;
  /** Where the next email is; null when none is in the line. */
  stage: "waiting" | "sending" | "sent" | "failed" | null;
  test: boolean;
  /** Paused, done for today, or out of sends. */
  resting: boolean;
}): Step[] {
  const gone = stage === "sending" || stage === "sent" || stage === "failed";
  const where = test ? "to your own inbox" : "from your Gmail";
  return [
    { label: !stage ? "Look for jobs that fit" : fits > 1 ? `Found ${fits} jobs that fit` : "Found a job that fits", state: stage ? "done" : resting ? "later" : "now" },
    { label: stage ? "CV and email written" : "Write the CV and email", state: stage ? "done" : "later" },
    { label: "Time for you to read it", state: gone ? "done" : stage ? "now" : "later" },
    { label: stage === "sent" ? `Sent ${where}` : stage === "sending" ? `Sending ${where}` : stage === "failed" ? "Not sent" : `Send ${where}`, state: stage === "sent" ? "done" : gone ? "now" : "later" },
  ];
}
