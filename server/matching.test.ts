import { describe, expect, it } from "vitest";
import { freshnessOf } from "@shared/freshness";
import { EMPTY_PROFILE, type CareerProfile, type JobSummary } from "@shared/jobs";
import { blockers, matchJob } from "@shared/matching";
import { matchingRole, rankJobs } from "@shared/recommend";

const job = (over: Partial<JobSummary> = {}): JobSummary => ({
  id: "1", title: "Front End Engineer", company: "Acme", location: "Bengaluru", cities: ["Bengaluru"],
  workMode: "onsite", level: "unknown", minYears: null, isTech: true, skills: ["React"],
  employmentType: null, salary: null, postedAt: null, source: "lever", publisher: null,
  applyUrl: "https://example.com/a", firstSeenAt: "2026-12-01T00:00:00.000Z", lastSeenAt: "2026-12-01T00:00:00.000Z",
  ...over,
});
const fresher: CareerProfile = { ...EMPTY_PROFILE, skills: ["React"], yearsExperience: 0, cities: ["Kochi"] };
const ruledOut = (j: JobSummary, p: CareerProfile) => blockers(matchJob(j, p)).map(c => c.label);

describe("role names", () => {
  it("treats common spellings as one role", () => {
    expect(matchingRole("Front-End Engineer II", ["Frontend Developer"])).toBe("Frontend Developer");
    expect(matchingRole("SDE 1", ["Software Engineer"])).toBe("Software Engineer");
    expect(matchingRole("Full Stack Developer", ["Fullstack Engineer"])).toBe("Fullstack Engineer");
    expect(matchingRole("Backend Engineer", ["Frontend Developer"])).toBeNull();
  });

  it("does not need the qualifier in a wanted role, or count AI used as a tool", () => {
    expect(matchingRole("Senior AI/ML Engineer", ["Applied AI Engineer"])).toBe("Applied AI Engineer");
    expect(matchingRole("Full Stack Developer – AI-Assisted Development", ["Applied AI Engineer"])).toBeNull();
    expect(matchingRole("Research Scientist", ["Applied Scientist"])).toBeNull();
    expect(matchingRole("Business Development Intern – AI", ["Applied AI Engineer"])).toBeNull();
  });
});

describe("hard eligibility", () => {
  it("rules out senior titles for a fresher even when skills overlap", () => {
    const senior = job({ title: "Senior Frontend Engineer", level: "senior", cities: ["Kochi"] });
    expect(ruledOut(senior, fresher)).toContain("Level");
    expect(rankJobs([senior], fresher)).toEqual([]);
  });

  it("rules out other cities unless the person would move or lists the state", () => {
    expect(ruledOut(job(), fresher)).toEqual(["Location"]);
    expect(ruledOut(job(), { ...fresher, relocate: true })).toEqual([]);
    expect(ruledOut(job(), { ...fresher, states: ["Karnataka"] })).toEqual([]);
  });

  it("reads no chosen work mode as any, so remote jobs elsewhere stay in", () => {
    const remote = job({ workMode: "remote" });
    expect(ruledOut(remote, fresher)).toEqual([]);
    expect(ruledOut(remote, { ...fresher, workModes: ["onsite"] })).toEqual(["Location", "Work mode"]);
  });

  it("does not rule out what the listing does not say", () => {
    expect(ruledOut(job({ cities: [], workMode: "unknown" }), { ...fresher, minSalaryLpa: 6 })).toEqual([]);
  });

  it("rules out excluded companies and pay plainly below the minimum", () => {
    const base = { ...fresher, relocate: true };
    expect(ruledOut(job(), { ...base, excludedCompanies: ["acme"] })).toEqual(["Company"]);
    const low = job({ salary: "INR 3,00,000–4,00,000 (per year salary)" });
    expect(ruledOut(low, { ...base, minSalaryLpa: 6 })).toEqual(["Salary"]);
    expect(ruledOut(job({ salary: "USD 90,000 (per year salary)" }), { ...base, minSalaryLpa: 6 })).toEqual([]);
  });
});

describe("freshness", () => {
  const now = new Date("2026-12-26T12:00:00.000Z");
  it.each([
    ["2026-12-26T01:00:00.000Z", "Very recent"],
    ["2026-12-24T12:00:00.000Z", "Recent"],
    ["2026-12-20T12:00:00.000Z", "Fresh"],
    ["2026-12-15T12:00:00.000Z", "Older"],
    ["2026-10-01T12:00:00.000Z", "Check it's still open"],
    [null, "Date not stated"],
  ])("%s is %s", (posted, label) => {
    expect(freshnessOf(posted, now).label).toBe(label);
  });
});
