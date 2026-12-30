import { describe, expect, it } from "vitest";
import { scoreResumeDeterministic } from "./aiResumeAnalyzer";
import { scoreJdQuality } from "./jdAnalyzer";
import { computeCoverLetterQualityScore } from "./coverLetterGenerator";

describe("data behind the named checks", () => {
  it("tags every CV check with the part of the CV it looked at", () => {
    const { checks } = scoreResumeDeterministic({
      header: { name: "Asha" },
      summary: "Short one.",
      projects: [{ name: "Todo", description: "App" }],
    });
    expect(checks.every((c) => c.category)).toBe(true);
    expect(checks.filter((c) => c.category === "summary").map((c) => c.id)).toContain("summary_length");
    expect(checks.filter((c) => c.category === "projects").map((c) => c.id)).toContain("project_thin_desc");
  });

  it("lists each thing a job description was checked for", () => {
    const { checks } = scoreJdQuality("We need a developer.", {
      experiencePatterns: [],
      degreeKeywords: [],
      locations: [],
    } as any);
    expect(checks).toHaveLength(9);
    expect(checks[0]).toMatchObject({ name: "Job title", state: "found" });
    expect(checks[1]).toMatchObject({ name: "Responsibilities", state: "attention" });
  });

  it("lists each thing a cover letter was checked for", () => {
    const { checks } = computeCoverLetterQualityScore(
      {
        greeting: "",
        subject: "Application",
        opening: "Hello",
        bodyParagraphs: ["Body"],
        closing: "Thanks",
        signoff: "Asha",
        fullText: "Hello Body Thanks",
        evidenceUsed: [],
        unsupportedClaimWarnings: [],
      },
      { requirementMatches: [], atsKeywords: { matched: [] }, matchedRequiredSkills: [] } as any,
      "standard" as any,
    );
    const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(byId.parts).toMatchObject({ state: "attention", details: ["No greeting."] });
    expect(byId.claims.state).toBe("found");
    expect(byId.evidence.state).toBe("attention");
  });
});
