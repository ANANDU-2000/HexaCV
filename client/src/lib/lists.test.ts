import { describe, expect, it } from "vitest";
import type { Interview } from "@shared/career";
import { answersToRetry, filterSaved, sortSaved } from "./lists";

const ids = (list: { id?: string; jobId?: string }[]) => list.map(x => x.id ?? x.jobId);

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
