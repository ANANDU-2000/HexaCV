/** Sending hours in the person's own time zone. */
import { sendGap } from "@shared/automation";

type Window = { startTime: string; endTime: string; timezone: string; weekdaysOnly?: boolean; quietDay?: string | null };

export function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function localParts(at: Date, timezone: string): { day: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map(p => [p.type, p.value])
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

export function inWindow(at: Date, window: Window): boolean {
  const { day, minutes } = localParts(at, window.timezone);
  if (day === window.quietDay) return false;
  if (window.weekdaysOnly && [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())) return false;
  return minutes >= toMinutes(window.startTime) && minutes < toMinutes(window.endTime);
}

const STEP = 5 * 60_000;

/** `from` if it is inside sending hours, else the next time that is. */
export function nextSendTime(from: Date, window: Window, afterDay?: string): Date {
  // Stepping through real instants keeps daylight-saving changes right.
  for (let t = from.getTime(), end = t + 9 * 86_400_000; t < end; t += STEP) {
    const at = new Date(t);
    if (inWindow(at, window) && (!afterDay || localParts(at, window.timezone).day > afterDay)) return at;
  }
  return new Date(from.getTime() + 86_400_000);
}

/**
 * The first time from `from` that is inside sending hours, apart from every time
 * in `taken`, and on a day with room left. This is the time the person is shown.
 */
export function nextFreeSlot(from: Date, window: Window, taken: Date[], perDay: number): Date {
  const gap = sendGap(window, perDay) * 60_000;
  const dayOf = (at: Date) => localParts(at, window.timezone).day;
  const perDayTaken = new Map<string, number>();
  for (const at of taken) perDayTaken.set(dayOf(at), (perDayTaken.get(dayOf(at)) ?? 0) + 1);

  let at = nextSendTime(new Date(Math.ceil(from.getTime() / STEP) * STEP), window);
  for (let tries = 0; tries < 500; tries++) {
    if ((perDayTaken.get(dayOf(at)) ?? 0) >= perDay) {
      at = nextSendTime(new Date(at.getTime() + STEP), window, dayOf(at));
      continue;
    }
    const near = taken.find(t => Math.abs(t.getTime() - at.getTime()) < gap);
    if (!near) return at;
    at = nextSendTime(new Date(Math.ceil((near.getTime() + gap) / STEP) * STEP), window);
  }
  return at;
}
