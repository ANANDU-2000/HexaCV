/** The dates an admin page is showing, as days in India. */
import { dayRange, istDay, shiftDay } from "@shared/adminMetrics";

export const RANGES = [
  { id: "today", label: "Today", days: 1 },
  { id: "7", label: "7 days", days: 7 },
  { id: "28", label: "28 days", days: 28 },
  { id: "90", label: "90 days", days: 90 },
  { id: "custom", label: "Custom", days: 0 },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];

export type Range = { id: RangeId; start: string; end: string; days: number; from: string; to: string };
export type RangeProblem = { id: RangeId; start: string; end: string; problem: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Reads a range from the address, falling back to 28 days. */
export function rangeFrom(
  id: string | null,
  start: string | null,
  end: string | null,
  now = new Date()
): Range | RangeProblem {
  const today = istDay(now);
  const preset = RANGES.find(range => range.id === id) ?? RANGES[2];
  if (preset.id !== "custom") {
    const first = shiftDay(today, 1 - preset.days);
    return { id: preset.id, start: first, end: today, days: preset.days, ...dayRange(first, today) };
  }
  const first = start && DATE.test(start) ? start : shiftDay(today, -27);
  const last = end && DATE.test(end) ? end : today;
  const gap = (Date.parse(last) - Date.parse(first)) / 86_400_000;
  const problem = Number.isNaN(gap)
    ? "Pick two real dates."
    : gap < 0
      ? "Pick a start date on or before the end date."
      : gap > 365
        ? "Pick a year or less."
        : null;
  if (problem) return { id: "custom", start: first, end: last, problem };
  return { id: "custom", start: first, end: last, days: gap + 1, ...dayRange(first, last) };
}
