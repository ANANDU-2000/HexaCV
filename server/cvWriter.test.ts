import { swapWording } from "./cv/router";
import { ensureStandardResumeSections } from "../client/src/lib/resumeSections";
import { EMPTY_PROFILE } from "@shared/jobs";
import { fillBlanks, suggestProfile } from "@shared/suggestProfile";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyChanges, mergeContent } from "@shared/applications";
import { cvQuestions } from "@shared/cvQuestions";
import { candidateStage, blockOrder, workMonths } from "@shared/cvOrder";
import type { ResumeSection } from "@shared/types";

vi.mock("./usageTracker", () => ({ trackedInvokeLLM: vi.fn() }));
import { trackedInvokeLLM } from "./usageTracker";
import { cvLines, writeCv } from "./cv/writer";

const ask = vi.mocked(trackedInvokeLLM);
const reply = (value: unknown) => ({ choices: [{ message: { content: JSON.stringify(value) } }] }) as never;

const sections: ResumeSection[] = [
  { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha Nair", email: "asha@example.test", phone: "", location: "Kochi", links: [] } } },
  { id: "s", type: "summary", order: 2, visible: true, content: { summary: "" } },
  { id: "k", type: "skills", order: 3, visible: true, content: { skills: [{ category: "Web", skills: ["React"] }] } },
  { id: "e", type: "experience", order: 4, visible: true, content: { experiences: [{ id: "1", company: "Acme", role: "Developer", startDate: "Jan 2023", endDate: "", current: true, description: ["Responsible for the admin screens in React", "Helped with fixing bugs reported by users"] }] } },
];
const bullet = "experience:1:0";
const better = "Built the admin screens in React";

beforeEach(() => ask.mockReset());

describe("CV writer", () => {
  it("keeps a supported rewrite and refuses one with a new figure", async () => {
    ask
      .mockResolvedValueOnce(reply({ lines: [{ id: bullet, text: better }, { id: "experience:1:1", text: "Fixed 40 bugs reported by users" }] }))
      .mockResolvedValueOnce(reply({ findings: [], questions: [] }))
      // The correction round repeats the made-up figure, and then again.
      .mockResolvedValue(reply({ lines: [{ id: "experience:1:1", text: "Fixed 40 bugs reported by users" }] }));
    const result = await writeCv(sections, {});
    const written = mergeContent(applyChanges(sections, result.changes, [])).experiences![0].description;
    expect(written).toEqual([better, "Helped with fixing bugs reported by users"]);
    expect(result.corrections.length).toBeLessThanOrEqual(2);
    expect(result.findings[0][0]).toMatchObject({ id: "experience:1:1", problem: "unsupported" });
  });

  it("sends a flagged line back once and takes the correction", async () => {
    ask
      .mockResolvedValueOnce(reply({ lines: [{ id: bullet, text: "Built all the admin screens in React" }] }))
      .mockResolvedValueOnce(reply({ findings: [{ id: bullet, problem: "changed_meaning", note: "Drop 'all'." }], questions: [] }))
      .mockResolvedValueOnce(reply({ lines: [{ id: bullet, text: better }] }))
      .mockResolvedValueOnce(reply({ findings: [], questions: [] }));
    const result = await writeCv(sections, {});
    expect(result.changes[0].after[0]).toBe(better);
    expect(ask).toHaveBeenCalledTimes(4);
  });

  it("keeps only plain checks, and says so, when the review fails", async () => {
    ask.mockResolvedValueOnce(reply({ lines: [{ id: bullet, text: better }] })).mockRejectedValueOnce(new Error("down"));
    const result = await writeCv(sections, {});
    expect(result.reviewed).toBe(false);
    expect(result.changes).toHaveLength(1);
  });

  it("offers every prose line and asks about what is missing", () => {
    expect(cvLines(sections).map(l => l.id)).toEqual(["summary", "experience:1:0", "experience:1:1"]);
    expect(cvQuestions(sections).join(" ")).toContain("phone");
  });
});

describe("section order", () => {
  const job = (role: string, startDate: string, endDate: string) => ({ id: role, company: "Acme", role, startDate, endDate, current: false, description: [] });

  it("counts overlapping jobs once and leaves internships out", () => {
    expect(workMonths([job("Developer", "Jan 2022", "Dec 2022"), job("Analyst", "Jun 2022", "Dec 2022"), job("Intern", "Jan 2020", "Dec 2020")])).toBe(12);
  });

  it("leads with projects for a fresher and research for an academic", () => {
    const fresher = mergeContent([{ id: "e", type: "experience", order: 1, visible: true, content: { experiences: [job("ML Intern", "Jan 2025", "Jun 2025")] } }]);
    expect(candidateStage(fresher)).toBe("fresher");
    expect(blockOrder([], fresher).slice(0, 5)).toEqual(["summary", "skills", "projects", "education", "experience"]);
    const academic = { customSections: [{ id: "c", title: "Publications", items: [{ id: "1", title: "A paper" }] }] };
    expect(blockOrder([], academic)[1]).toBe("custom:interests");
    expect(candidateStage(academic)).toBe("academic");
    const engineer = { ...academic, experiences: [{ id: "e", role: "AI Engineer", company: "A", startDate: "Aug 2022", endDate: "", current: true, description: [] }] };
    expect(candidateStage(engineer)).toBe("experienced");
  });

  it("keeps the order a person arranged", () => {
    const moved: ResumeSection[] = [
      { id: "h", type: "header", order: 1, visible: true, content: {} },
      { id: "p", type: "projects", order: 2, visible: true, content: {} },
      { id: "s", type: "summary", order: 3, visible: true, content: {} },
    ];
    expect(blockOrder(moved, {}).slice(0, 2)).toEqual(["projects", "summary"]);
  });
});

describe("filling job preferences from a CV", () => {
  const header = { name: "A", email: "a@b.in", phone: "", location: "Bangalore, India", links: [], jobTitle: "Python Developer" };
  const cv = (content: object, order = 2) => [
    { id: "h", type: "header" as const, order: 1, visible: true, content: { header } },
    { id: "x", type: "experience" as const, order, visible: true, content },
  ];
  const job = { id: "1", role: "Developer", company: "Acme", startDate: "Jan 2023", endDate: "Dec 2024", current: false, description: ["Built APIs in Python."] };

  it("reads city, role, skills and whole years, and leaves unreadable dates blank", () => {
    const found = suggestProfile(cv({ experiences: [job] }), new Date("2026-06-01"));
    expect(found).toMatchObject({ cities: ["Bengaluru"], targetRoles: ["Python Developer"], yearsExperience: 2 });
    expect(found.skills).toContain("Python");
    expect(suggestProfile(cv({ experiences: [{ ...job, startDate: "" }] })).yearsExperience).toBeNull();
  });

  it("takes the years the CV states over the sum of every job", () => {
    const old = { ...job, id: "2", role: "Operations Associate", startDate: "Jan 2017", endDate: "Dec 2022" };
    const summary = { id: "s", type: "summary" as const, order: 3, visible: true, content: { summary: "Engineer with 1 year of production experience." } };
    expect(suggestProfile([...cv({ experiences: [job, old] }), summary], new Date("2026-06-01")).yearsExperience).toBe(1);
  });

  it("never replaces what the person set", () => {
    const set = { ...EMPTY_PROFILE, cities: ["Kochi"], yearsExperience: 5, targetRoles: ["Lead"] };
    expect(fillBlanks(set, suggestProfile(cv({ experiences: [job] })))).toMatchObject({
      cities: ["Kochi"],
      yearsExperience: 5,
      targetRoles: ["Lead"],
      headline: "Python Developer",
    });
  });
});

describe("switching a rewrite", () => {
  const change = { id: "experience:e", kind: "experience" as const, itemId: "e", label: "Job", before: ["did bugs"], after: ["Fixed bugs."], accepted: true };
  const cv = (description: string[]) => [
    { id: "experience", type: "experience" as const, order: 4, visible: true, content: { experiences: [{ id: "e", role: "Dev", company: "A", startDate: "", endDate: "", current: false, description }] } },
  ];

  it("leaves lines added since", () => {
    const next = swapWording(cv(["Fixed bugs.", "Added by me"]), change, change.after, change.before);
    expect(next?.[0].content.experiences?.[0].description).toEqual(["did bugs", "Added by me"]);
  });

  it("changes nothing when the person rewrote the line", () => {
    expect(swapWording(cv(["My own words"]), change, change.after, change.before)).toBeNull();
  });
});

describe("an older saved CV", () => {
  it("is not reordered for lacking some sections", () => {
    const sections = ["header", "experience", "education"].map((type, i) => ({ id: type, type: type as "header", order: i + 1, visible: true, content: {} }));
    const resume = ensureStandardResumeSections({ id: "r", userId: "", title: "", templateId: "", sections, createdAt: new Date(), updatedAt: new Date() });
    expect(resume.sections.map(s => s.type).slice(0, 4)).toEqual(["header", "summary", "skills", "experience"]);
  });
});
