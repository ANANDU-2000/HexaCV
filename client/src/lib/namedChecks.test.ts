import { describe, expect, it } from "vitest";
import { cvChecks, matchChecks, sectionChecks } from "./namedChecks";

const category = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  label: id,
  score: 73,
  weight: 10,
  applied: true,
  notes: [] as string[],
  ...over,
});

describe("cvChecks", () => {
  it("says what was looked at and lists what needs attention", () => {
    const [contact] = cvChecks({
      categoryScores: [category("contact", { notes: ["Phone number present"] })],
      checks: [{ id: "missing_email", severity: "high", message: "Email is missing from the header.", category: "contact" }],
    });
    expect(contact).toEqual({
      id: "contact",
      name: "Contact details",
      looked: "Name, email, phone, location and links in the header",
      state: "attention",
      details: ["Email is missing from the header."],
    });
  });

  it("reports what it found when nothing is wrong, ignoring the aligned-terms note", () => {
    const [target] = cvChecks({
      categoryScores: [category("alignment", { notes: ['Target role "Developer": 1/1 key term matched in the resume'] })],
      checks: [{ id: "aligned_terms", severity: "low", message: "Aligned terms found: developer.", category: "alignment" }],
    });
    expect(target.state).toBe("found");
    expect(target.details).toEqual(['Target role "Developer": 1/1 key term matched in the resume']);
  });

  it("marks a check that did not apply as not checked", () => {
    const [projects] = cvChecks({ categoryScores: [category("projects", { applied: false, score: 0 })], checks: [] });
    expect(projects.state).toBe("not_checked");
    expect(projects.details).toEqual(["No projects are listed."]);
  });
});

const match = {
  categories: [
    category("technical", { summary: "Partial skill coverage (1 of 2 requirements matched)." }),
    category("ats", { summary: "" }),
    category("softSkills", { summary: "The resume evidences 0 of 1 requested soft skills." }),
    category("certification", { applied: false, summary: "No certification requirement specified in the JD." }),
  ],
  requirementMatches: [
    { requirement: "React", required: true, status: "MATCH" },
    { requirement: "AWS", required: true, status: "MISSING" },
  ],
  experienceMatch: { status: "UNCLEAR" },
  educationMatch: { status: "UNCLEAR" },
  certificationMatch: { status: "UNCLEAR" },
  responsibilityMatch: { matched: [] },
  softSkillMatches: [{ softSkill: "Teamwork", status: "MISSING" }],
  atsKeywords: { matched: ["React"], missing: ["AWS"], percent: 50 },
  roleAlignment: "aligned",
};

describe("matchChecks", () => {
  it("names the skills that are not in the CV, without any percentage", () => {
    const checks = matchChecks(match);
    expect(checks.map((c) => c.state)).toEqual(["attention", "attention", "attention", "not_checked"]);
    expect(checks[0].details).toEqual(["Not found in your CV: AWS."]);
    expect(checks[1].details).toEqual(["1 of 2 keywords appear. Missing: AWS."]);
    expect(checks[3].details).toEqual(["No certification requirement specified in the JD."]);
    expect(JSON.stringify(checks)).not.toMatch(/%|\/100|score/i);
  });
});

describe("sectionChecks", () => {
  it("turns section findings into found or attention without the number", () => {
    const checks = sectionChecks([
      { section: "education", label: "Education", score: 90, summary: "Education satisfies the JD's stated requirement.", priority: "low" },
      { section: "ats", label: "ATS Keywords", score: 20, summary: "1 of 5 job keywords appear in the resume.", priority: "high" },
    ]);
    expect(checks.map((c) => [c.name, c.state])).toEqual([
      ["Education", "found"],
      ["Job keywords", "attention"],
    ]);
    expect(JSON.stringify(checks)).not.toMatch(/90|20|%/);
  });
});
