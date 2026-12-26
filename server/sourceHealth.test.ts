import { describe, expect, it } from "vitest";
import type { IndexEntry } from "./jobs/jobIndex";
import { sourceHealth } from "./jobs/sourceHealth";
import type { JobSettings, JobSource } from "./jobs/sources";

const now = new Date("2026-12-26T12:00:00.000Z");
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
const settings: JobSettings = { intervalHours: 6, searchIntervalHours: 24, searchMonthlyLimit: 100 };
const source = (over: Partial<JobSource> = {}): JobSource => ({
  id: "technopark-all", type: "technopark", token: "all", company: "Technopark", enabled: true,
  lastRunAt: ago(1), lastOkAt: ago(1), lastStatus: "ok", lastError: null, jobCount: 4, ...over,
});
const entry = (id: string, over: Partial<IndexEntry> = {}) =>
  ({ id, sourceId: "technopark-all", hidden: false, applyEmail: null, firstSeenAt: ago(24), ...over }) as IndexEntry;

describe("job source health", () => {
  it("counts open, new and email listings for that source only", () => {
    const entries = [
      entry("a", { applyEmail: "careers@a.test", emailBasis: "asked" }),
      entry("b", { applyEmail: "careers@b.test", emailBasis: "official" }),
      entry("c", { applyEmail: "hr@c.test", emailBasis: "contact", firstSeenAt: ago(24 * 9) }),
      entry("d"),
      entry("hidden", { hidden: true, applyEmail: "x@x.test", emailBasis: "asked" }),
      entry("other", { sourceId: "infopark-all" }),
    ];
    expect(sourceHealth(source(), settings, entries, now)).toEqual({
      state: "ok", note: null, open: 4, byEmail: 2, needYes: 1, newThisWeek: 3,
    });
  });

  it("flags a failing, silent, late or switched-off source", () => {
    const state = (over: Partial<JobSource>) => sourceHealth(source(over), settings, [], now).state;
    expect(state({ lastStatus: "error", lastError: "500" })).toBe("failing");
    expect(state({ lastStatus: "empty" })).toBe("check");
    expect(state({ lastStatus: null, lastRunAt: null })).toBe("check");
    expect(state({ lastRunAt: ago(20) })).toBe("check");
    // Listings still waiting leave no run time; the last success stands in.
    expect(state({ lastRunAt: null })).toBe("ok");
    expect(state({ enabled: false, lastStatus: "error" })).toBe("off");
  });
});
