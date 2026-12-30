import { describe, expect, it } from "vitest";
import { matchResumeToJob } from "./resumeJobMatcher";
import { optimizeResume } from "./resumeOptimizer";

const cv = {
  header: { name: "Asha Rao", email: "asha@example.test" },
  experiences: [
    { role: "Web Developer Intern", company: "Example Labs", startDate: "Jun 2025", endDate: "Nov 2025", description: ["Built React pages"] },
  ],
  educations: [{ degree: "B.Tech", field: "Computer Science", institution: "Example College", graduationDate: "2025" }],
};

describe("what the job comparison reports", () => {
  it("counts a B.Tech as the degree a job asks for", async () => {
    const match = await matchResumeToJob(cv, "Developer. A degree is required.");
    expect(match.educationMatch.status).toBe("MATCH");
  });

  it("does not count a school certificate as a degree", async () => {
    const school = { ...cv, educations: [{ degree: "Higher Secondary", field: "Science", institution: "Example School" }] };
    const match = await matchResumeToJob(school, "Developer. A degree is required.");
    expect(match.educationMatch.status).toBe("MISSING");
  });

  it("never marks a section fine while saying it falls short of the job", async () => {
    const result = await optimizeResume(cv, { jobDescription: "Developer. 5 years of experience required. A PhD is required." });
    const finding = (section: string) => result.sectionFindings.find((f) => f.section === section)!;
    expect(finding("experience").priority).not.toBe("low");
    expect(finding("education").priority).not.toBe("low");
  });
});
