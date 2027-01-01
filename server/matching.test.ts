import { describe, expect, it } from "vitest";
import { freshnessOf } from "@shared/freshness";
import { EMPTY_PROFILE, type CareerProfile, type JobSummary } from "@shared/jobs";
import { blockers, matchJob } from "@shared/matching";
import { matchingRole, otherName, rankJobs } from "@shared/recommend";
import { sameWork } from "@shared/roles";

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

  it("finds business development for someone who asks for it", () => {
    expect(matchingRole("Business Development Executive (BDE)", ["Business Development Executive"])).toBe("Business Development Executive");
    expect(matchingRole("Business Development Executive", ["Software Engineer"])).toBeNull();
  });

  it("knows other names for the same job, and only those", () => {
    for (const [title, role] of [
      ["Inside Sales Executive", "Business Development Executive"],
      ["Finance & Accounts Executive", "Accountant"],
      ["Associate-Finance & Accounts", "Accountant"],
      ["IT Recruiter", "HR Executive"],
      ["SEO Trainee", "Digital Marketing Executive"],
      ["QA Engineer", "Software Tester"],
      ["Full-Stack Developer", "Web Developer"],
    ]) expect(sameWork(title, role), title).toBe(true);
    for (const [title, role] of [
      ["Backend Engineer", "Frontend Developer"],
      ["DevOps Engineer", "Software Developer"],
      ["Business Development Executive", "Software Developer"],
      ["SEO Content Writer", "Digital Marketing Executive"],
      ["Data Analyst- Finance", "Accountant"],
      ["Specialist Sales Engineer, Cloud", "Sales Executive"],
      ["Telecaller", "Sales Executive"],
      ["Graphic Designer", "UI/UX Designer"],
    ]) expect(sameWork(title, role), title).toBe(false);
  });

  it("needs their skills for another software title, and no internship once they have experience", () => {
    const wants = (over: Partial<CareerProfile>) => ({ ...fresher, targetRoles: ["Software Developer"], skills: ["React", "Node.js"], ...over });
    const full = job({ title: "Full Stack Developer", skills: ["React", "Node.js", "MongoDB"] });
    expect(otherName(full, wants({}), ["React", "Node.js"])).toBe("Software Developer");
    expect(otherName(full, wants({}), ["React"])).toBeNull();
    expect(otherName(job({ title: "Full Stack Developer (.NET)" }), wants({}), ["React", "Node.js"])).toBeNull();
    const intern = job({ title: "Sales Intern", level: "intern" });
    expect(otherName(intern, wants({ targetRoles: ["Sales Executive"] }), [])).toBe("Sales Executive");
    expect(otherName(intern, wants({ targetRoles: ["Sales Executive"], yearsExperience: 2 }), [])).toBeNull();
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
