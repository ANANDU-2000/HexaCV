import { describe, expect, it } from "vitest";
import type { JobSummary } from "@shared/jobs";
import { hiringSnapshot } from "@shared/snapshot";

const now = new Date("2026-12-29T00:00:00Z");
const job = (title: string, over: Partial<JobSummary> = {}) =>
  ({ title, skills: [], cities: [], minYears: null, workMode: "unknown", postedAt: null, firstSeenAt: "2026-01-01T00:00:00Z", ...over }) as JobSummary;

describe("hiringSnapshot", () => {
  const rows = hiringSnapshot(
    [
      job("React Developer (Fresher) - Kochi", { skills: ["React", "CSS"], minYears: 0, cities: ["Kochi"] }),
      job("React Developer", { skills: ["React"], minYears: 3, postedAt: "2026-12-28T00:00:00Z", workMode: "remote" }),
      job("Python Developer"),
      job("Sales Executive"),
    ],
    now
  );

  it("counts every listing under all roles and hides thin fields", () => {
    expect(rows.map(row => [row.key, row.total])).toEqual([["all", 4], ["software", 3]]);
  });

  it("groups one role written two ways and counts only what listings say", () => {
    const software = rows[1];
    expect(software.roles[0]).toEqual({ name: "React Developer", count: 2 });
    expect(software.skills[0]).toEqual({ name: "React", count: 2 });
    expect(software).toMatchObject({ freshers: 1, yearsNotStated: 1, newThisWeek: 1, remote: 1 });
  });

  it("keeps the part after a comma when the first word says too little", () => {
    const [all] = hiringSnapshot([job("Manager, Sales"), job("Software Engineer, Payments")], now);
    expect(all.roles.map(role => role.name)).toEqual(["Manager, Sales", "Software Engineer"]);
  });

  it("copes with no listings", () => {
    expect(hiringSnapshot([], now)).toHaveLength(1);
  });
});
