import { describe, expect, it } from "vitest";
import type { ApplicationSummary } from "@shared/applications";
import type { Interview } from "@shared/career";
import { answersToRetry, filterSaved, sortApplications, sortSaved } from "./lists";

const app = (id: string, more: Partial<ApplicationSummary> = {}): ApplicationSummary => ({
  id,
  status: "applied",
  followUpDate: null,
  appliedAt: null,
  interviewAt: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  title: "Developer",
  company: "Example",
  ...more,
});
const ids = (list: { id?: string; jobId?: string }[]) => list.map(x => x.id ?? x.jobId);

describe("sortApplications", () => {
  const list = [
    app("a", { company: "beta", followUpDate: "2027-01-09", updatedAt: "2026-12-05T00:00:00.000Z" }),
    app("b", { company: "Acme", appliedAt: "2026-12-20T09:00:00.000Z", updatedAt: "2026-12-09T00:00:00.000Z" }),
    app("c", { company: "Cedar", followUpDate: "2027-01-02", appliedAt: "2026-12-22T09:00:00.000Z" }),
    app("done", { company: "Aaa", status: "rejected", followUpDate: "2026-12-01" }),
  ];

  it("orders by last change, follow-up, applied date or company", () => {
    expect(ids(sortApplications(list, "changed"))).toEqual(["b", "a", "c", "done"]);
    // A closed application has nothing left to follow up, whatever date it still holds.
    expect(ids(sortApplications(list, "followUp"))).toEqual(["c", "a", "b", "done"]);
    expect(ids(sortApplications(list, "applied"))).toEqual(["c", "b", "a", "done"]);
    expect(ids(sortApplications(list, "company"))).toEqual(["done", "b", "a", "c"]);
  });

  it("leaves the list it was given alone", () => {
    const before = ids(list);
    sortApplications(list, "company");
    expect(ids(list)).toEqual(before);
  });
});

describe("saved jobs", () => {
  const job = (jobId: string, title: string, company: string, savedAt: string, open = true) => ({
    jobId, title, company, savedAt, open, location: "Pune", applyUrl: "https://example.com",
  });
  const jobs = [
    job("1", "React developer", "Beta", "2026-12-20"),
    job("2", "Analyst", "acme", "2026-12-22", false),
    job("3", "Support engineer", "Cedar", "2026-12-10"),
  ];

  it("finds by role, company or place, and by whether it is still listed", () => {
    expect(ids(filterSaved(jobs, " REACT ", "all"))).toEqual(["1"]);
    expect(ids(filterSaved(jobs, "acme", "all"))).toEqual(["2"]);
    expect(ids(filterSaved(jobs, "pune", "open"))).toEqual(["1", "3"]);
    expect(ids(filterSaved(jobs, "", "closed"))).toEqual(["2"]);
  });

  it("sorts by when it was saved, role or company", () => {
    expect(ids(sortSaved(jobs, "newest"))).toEqual(["2", "1", "3"]);
    expect(ids(sortSaved(jobs, "oldest"))).toEqual(["3", "1", "2"]);
    expect(ids(sortSaved(jobs, "role"))).toEqual(["2", "1", "3"]);
    expect(ids(sortSaved(jobs, "company"))).toEqual(["2", "1", "3"]);
  });
});

describe("answersToRetry", () => {
  const q = (question: string, rating: number | null, attempts = 1) => ({
    question,
    answer: "x",
    attempts,
    feedback: rating === null ? null : { rating, strengths: [], improvements: [`Improve ${question}`], outline: "" },
  });
  const set = (id: string, questions: ReturnType<typeof q>[]): Interview => ({
    id, topic: "SQL", questions, createdAt: "2026-12-01", updatedAt: "2026-12-01",
  });

  it("lists the lowest rated answers that can still be tried, worst first", () => {
    const found = answersToRetry([
      set("s1", [q("good", 5), q("fair", 3), q("unanswered", null, 0), q("used up", 1, 3)]),
      set("s2", [q("poor", 1), q("ok", 4), q("weak", 2)]),
    ]);
    expect(found.map(f => [f.setId, f.index, f.question, f.rating])).toEqual([
      ["s2", 0, "poor", 1],
      ["s2", 2, "weak", 2],
      ["s1", 1, "fair", 3],
    ]);
  });

  it("shows at most three, and none when every answer was rated well", () => {
    expect(answersToRetry([set("s", [q("a", 1), q("b", 1), q("c", 2), q("d", 2)])])).toHaveLength(3);
    expect(answersToRetry([set("s", [q("a", 4)])])).toEqual([]);
  });
});
