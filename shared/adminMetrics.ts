/** Dates and sums for the admin area. Times are stored in UTC and read as days in India. */
const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;

const time = (value: Date | string) => (value instanceof Date ? value.getTime() : Date.parse(value));

/** The day in India a moment falls on, as YYYY-MM-DD. */
export const istDay = (value: Date | string): string => new Date(time(value) + IST).toISOString().slice(0, 10);

/** Midnight in India at the start of a YYYY-MM-DD day. */
export const istStart = (day: string): Date => new Date(Date.parse(`${day}T00:00:00.000Z`) - IST);

export const shiftDay = (day: string, by: number): string =>
  new Date(Date.parse(`${day}T00:00:00.000Z`) + by * DAY).toISOString().slice(0, 10);

/** Every day in India from `from` to `to`, both included. */
export function istDays(from: Date, to: Date): string[] {
  const last = istDay(to);
  const days: string[] = [];
  for (let day = istDay(from); day <= last; day = shiftDay(day, 1)) days.push(day);
  return days;
}

/** A range of whole days in India, ready to send to the server. */
export const dayRange = (start: string, end: string) => ({
  from: istStart(start).toISOString(),
  to: new Date(istStart(shiftDay(end, 1)).getTime() - 1).toISOString(),
});

/**
 * The equal period just before. When the range is still running, the earlier one
 * stops at the same point, so half a day is never compared with a whole one.
 */
export function previousWindow(from: Date, to: Date, now = new Date()): { from: Date; to: Date } {
  const span = to.getTime() - from.getTime() + 1;
  const reached = Math.max(from.getTime(), Math.min(to.getTime(), now.getTime()));
  return { from: new Date(from.getTime() - span), to: new Date(reached - span) };
}

/** Percent change to one decimal, or null when there is nothing earlier to compare with. */
export function percentChange(current: number, previous: number | null | undefined): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

type Order = { status: string; amountPaise: number; userId: string };

/** Money from stored orders. Pending checkouts are never revenue, and refunded money is not kept. */
export function moneySummary(orders: Order[]) {
  const of = (status: string) => orders.filter(order => order.status === status);
  const sum = (list: Order[]) => list.reduce((total, order) => total + order.amountPaise, 0);
  const verified = of("verified");
  const refunded = of("refunded");
  const failed = of("failed").length;
  const paid = verified.length + refunded.length;
  const grossPaise = sum(verified) + sum(refunded);
  return {
    grossPaise,
    refundedPaise: sum(refunded),
    netPaise: sum(verified),
    averagePaise: paid ? Math.round(grossPaise / paid) : 0,
    /** Payments that went through, including any refunded later. */
    paid,
    verified: verified.length,
    refunded: refunded.length,
    failed,
    pending: of("pending").length,
    /** Of payments that finished one way or the other. Null when none did. */
    successPercent: paid + failed ? Math.round((paid / (paid + failed)) * 1000) / 10 : null,
    customers: new Set(verified.map(order => order.userId)).size,
  };
}

/** Each step with its share of the first step and what was lost since the one before. */
export function funnelSteps(steps: { step: string; users: number }[]) {
  const top = steps[0]?.users ?? 0;
  const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : null);
  return steps.map(({ step, users }, i) => {
    const before = i ? steps[i - 1]!.users : users;
    return {
      step,
      users,
      ofFirst: share(users, top),
      fromPrevious: i ? share(users, before) : null,
      /** Steps can be skipped, so a later one may have more people. That is not a loss. */
      lost: Math.max(0, before - users),
      lostPercent: i ? share(Math.max(0, before - users), before) : null,
    };
  });
}

/** One page of a list, with the page number kept inside what exists. */
export function pageOf<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { total: rows.length, pages, page: current, rows: rows.slice((current - 1) * size, current * size) };
}
