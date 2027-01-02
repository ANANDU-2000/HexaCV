import { describe, expect, it } from "vitest";
import { dayRange, funnelSteps, istDay, istDays, moneySummary, pageOf, percentChange, previousWindow } from "@shared/adminMetrics";

describe("days in India", () => {
  it("turns over at 18:30 UTC", () => {
    expect(istDay("2026-12-31T18:29:59.999Z")).toBe("2026-12-31");
    expect(istDay("2026-12-31T18:30:00.000Z")).toBe("2027-01-01");
  });

  it("makes whole-day ranges and lists each day once", () => {
    const range = dayRange("2026-02-27", "2026-03-01");
    expect(range).toEqual({ from: "2026-02-26T18:30:00.000Z", to: "2026-03-01T18:29:59.999Z" });
    expect(istDays(new Date(range.from), new Date(range.to))).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]);
  });
});

describe("the earlier period", () => {
  const { from, to } = dayRange("2026-03-08", "2026-03-14");

  it("is the same length and ends where this one starts", () => {
    const before = previousWindow(new Date(from), new Date(to), new Date("2026-04-01T00:00:00Z"));
    expect(before.from.toISOString()).toBe(dayRange("2026-03-01", "2026-03-07").from);
    expect(before.to.toISOString()).toBe(dayRange("2026-03-01", "2026-03-07").to);
  });

  it("stops at the same point when this one is still running", () => {
    const now = new Date("2026-03-14T06:00:00.000Z");
    expect(previousWindow(new Date(from), new Date(to), now).to.toISOString()).toBe("2026-03-07T06:00:00.000Z");
  });

  it("gives no percentage when there is nothing earlier", () => {
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(5, null)).toBeNull();
    expect(percentChange(0, 4)).toBe(-100);
    expect(percentChange(3, 2)).toBe(50);
  });
});

describe("money", () => {
  const order = (status: string, amountPaise: number, userId = "a") => ({ status, amountPaise, userId });

  it("keeps pending out of revenue and refunds out of net", () => {
    expect(
      moneySummary([order("verified", 49900), order("refunded", 14900, "b"), order("pending", 99900), order("failed", 14900)])
    ).toMatchObject({
      grossPaise: 64800, refundedPaise: 14900, netPaise: 49900, averagePaise: 32400,
      paid: 2, pending: 1, failed: 1, successPercent: 66.7, customers: 1,
    });
  });

  it("has no success rate before any payment finishes", () => {
    expect(moneySummary([order("pending", 100)])).toMatchObject({ successPercent: null, averagePaise: 0 });
  });
});

describe("funnel and pages", () => {
  it("never shows a negative loss", () => {
    const [, second, third] = funnelSteps([{ step: "A", users: 10 }, { step: "B", users: 4 }, { step: "C", users: 5 }]);
    expect(second).toMatchObject({ ofFirst: 40, fromPrevious: 40, lost: 6, lostPercent: 60 });
    expect(third).toMatchObject({ ofFirst: 50, lost: 0, lostPercent: 0 });
  });

  it("keeps the page inside the list", () => {
    expect(pageOf([1, 2, 3], 9, 2)).toEqual({ total: 3, pages: 2, page: 2, rows: [3] });
    expect(pageOf([], 1, 2)).toEqual({ total: 0, pages: 1, page: 1, rows: [] });
  });
});
