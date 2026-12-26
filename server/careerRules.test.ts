import { describe, expect, it } from "vitest";
import { jobGaps, roleGaps } from "../shared/gaps";
import { EMPTY_PROFILE, type JobDetail, type JobSummary } from "../shared/jobs";
import { educationCheck, rankJobs } from "../shared/recommend";

const job = (id: string, over: Partial<JobSummary> = {}): JobSummary => ({
  id, title: "Developer", company: "Example", location: "Pune", cities: ["Pune"], workMode: "hybrid", level: "entry",
  minYears: 0, isTech: true, skills: ["React", "SQL"], employmentType: "Full-time", salary: null, postedAt: null,
  source: "greenhouse", publisher: null, applyUrl: "https://example.test/j", firstSeenAt: "2026-01-01", lastSeenAt: "2026-01-02",
  ...over,
});
const profile = { ...EMPTY_PROFILE, skills: ["React"], yearsExperience: 0, targetRoles: ["Frontend Developer"] };

describe("recommendations", () => {
  it("suggests only jobs that share a skill or a target role, role matches first", () => {
    const list = rankJobs(
      [job("none", { skills: ["Java"] }), job("skill"), job("role", { title: "Frontend Developer", skills: [] })],
      profile
    );
    expect(list.map(r => r.job.id)).toEqual(["role", "skill"]);
    expect(list[1].reasons[0]).toBe("You list 1 of its 2 named skills: React");
    expect(list[1].match.missing).toEqual(["SQL"]);
  });
  it("leaves out jobs asking for far more experience", () => {
    expect(rankJobs([job("senior", { minYears: 5 })], profile)).toEqual([]);
  });
  it("says nothing about education unless the listing asks", () => {
    expect(educationCheck("Build web pages", "bachelors")).toBeNull();
    expect(educationCheck("B.Tech or equivalent", "")?.status).toBe("unknown");
    expect(educationCheck("Bachelor's degree required", "diploma")?.status).toBe("differs");
  });
});

describe("gaps", () => {
  it("weighs a job's skills by where and how often they appear", () => {
    const detail: JobDetail = { ...job("a", { title: "React Developer", skills: ["React", "SQL", "Git"] }), description: "React. SQL queries and SQL reports. Git.", status: "open" };
    expect(jobGaps(detail, ["git"]).map(g => [g.skill, g.importance, g.have])).toEqual([
      ["React", "core", false], ["SQL", "important", false], ["Git", "useful", true],
    ]);
  });
  it("weighs a role's skills by how many listings name them", () => {
    const gaps = roleGaps([job("1"), job("2", { skills: ["React"] }), job("3", { skills: ["React"] }), job("4", { skills: ["React"] })], []);
    expect(gaps.map(g => [g.skill, g.importance])).toEqual([["React", "core"], ["SQL", "important"]]);
  });
});
