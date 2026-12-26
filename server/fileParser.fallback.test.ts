/** The rule-based parser runs when the model can't: it must not make things up. */
import { beforeAll, describe, expect, it } from "vitest";
import type { ParsedResume } from "@shared/types";

process.env.DATA_STORE = "memory";

let parse: (text: string) => Promise<ParsedResume>;

beforeAll(async () => {
  // No key, so the model call fails and the fallback reads the text.
  for (const key of Object.keys(process.env)) if (key.endsWith("_API_KEY")) delete process.env[key];
  parse = (await import("./fileParser")).parseResumeWithLLM;
});

const CV = `Asha Rao
Frontend Developer
asha@example.test | Bengaluru

Summary
Developer who builds web pages with React and Node.js.

Experience
Web Developer Intern, Example Labs
Jun 2025 - Nov 2025
- Built React pages for the customer help centre
- Wrote SQL queries for weekly reports

Projects
Expense Tracker
A React app that records daily expenses.

Education
B.Tech Computer Science, Example College, 2025
`;

describe("fallback resume parser", () => {
  it("keeps a finished job finished, with its dates and bullets", async () => {
    const { experiences } = await parse(CV);
    expect(experiences).toHaveLength(1);
    expect(experiences![0]).toMatchObject({
      role: "Web Developer Intern",
      company: "Example Labs",
      startDate: "Jun 2025",
      endDate: "Nov 2025",
      current: false,
      description: ["Built React pages for the customer help centre", "Wrote SQL queries for weekly reports"],
    });
  });

  it("does not call an undated job current", async () => {
    const { experiences } = await parse("Asha Rao\n\nExperience\nDeveloper, Example Labs\n- Built pages\n");
    expect(experiences![0]).toMatchObject({ current: false, endDate: "" });
  });

  it("keeps a running job current", async () => {
    const { experiences } = await parse("Asha Rao\n\nExperience\nDeveloper, Example Labs\nJan 2025 - Present\n- Built pages\n");
    expect(experiences![0]).toMatchObject({ startDate: "Jan 2025", endDate: "Present", current: true });
  });

  it("does not read degrees or technologies as web addresses", async () => {
    const { header } = await parse(CV);
    expect(header.links).toEqual([]);
    const linked = await parse("Asha Rao\nasha.dev.in github.com/asha\n");
    expect(linked.header.links?.map(l => l.url)).toEqual(["https://asha.dev.in", "https://github.com/asha"]);
  });

  it("keeps a project's description with the project, and the degree apart from the college", async () => {
    const { projects, educations } = await parse(CV);
    expect(projects).toHaveLength(1);
    expect(projects![0]).toMatchObject({ name: "Expense Tracker", description: "A React app that records daily expenses." });
    expect(educations![0]).toMatchObject({
      institution: "Example College",
      degree: "B.Tech Computer Science",
      graduationDate: "2025",
    });
  });
});
