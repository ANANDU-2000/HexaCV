import { describe, expect, it } from "vitest";
import { addsLevel, CLAIMS_FIT, sentences } from "@shared/writingRules";
import { datedAsWritten, notInProjects, ownHeadline, statedRole, toolsAsWritten } from "./cv/parsedChecks";

const shop = `Fathima K
i want job as frontend developer. i know html css javascript and little react.
i made a portfolio website and a todo app.
worked in a shop billing for some months.`;

const changer = `Suresh Iyer
Mechanical engineer moving into data analytics.

EXPERIENCE
Production Engineer, Deccan Auto, Pune
Aug 2021 - Jul 2025`;

describe("what was read from a CV", () => {
  it("does not mark a job current, or start it at Present, when the CV says neither", () => {
    const [job] = datedAsWritten([{ role: "Billing Assistant", startDate: "Present", endDate: "Present", current: true }], shop);
    expect(job).toMatchObject({ startDate: "", endDate: "", current: false });
  });

  it("keeps a current job the CV says is current", () => {
    const job = { role: "Developer", startDate: "July 2025", endDate: "Present", current: true };
    expect(datedAsWritten([job], "Developer\nJuly 2025 - Present")[0]).toEqual(job);
  });

  it("does not use a past job or an internship as the headline", () => {
    const past = [{ role: "Production Engineer", current: false }];
    expect(ownHeadline("Production Engineer", changer, past)).toBe("");
    const intern = [{ role: "Web Development Intern", current: true }];
    expect(ownHeadline("Web Development Intern", "Meera\nEDUCATION\nWeb Development Intern", intern)).toBe("");
  });

  it("keeps a headline the person wrote, or the job they hold now", () => {
    expect(ownHeadline("Senior Engineer", "Priya\n\nSenior Engineer\n\nSUMMARY", [{ role: "Senior Engineer" }])).toBe("Senior Engineer");
    expect(ownHeadline("Tech Lead", "A\nEXPERIENCE\nTech Lead - Present", [{ role: "Tech Lead", current: true }])).toBe("Tech Lead");
  });

  it("keeps a target role only when the CV names it", () => {
    expect(statedRole("Frontend Developer", shop)).toBe("Frontend Developer");
    expect(statedRole("Data Analyst", changer)).toBe("");
  });

  it("does not put a tool on a project that was written without it", () => {
    const tools = ["HTML", "CSS"];
    const read = [
      { name: "Portfolio Website", technologies: tools },
      { name: "Todo App", technologies: tools },
    ];
    expect(toolsAsWritten(read, shop).map(p => p.technologies)).toEqual([[], []]);
    const listed = [{ name: "Tracker", technologies: ["React", "Go"] }];
    expect(toolsAsWritten(listed, "Tracker\nBuilt with React.")[0].technologies).toEqual(["React"]);
  });

  it("does not list a project's prize a second time", () => {
    const projects = [{ name: "Line follower robot", description: "2nd prize at college tech fest" }];
    expect(notInProjects(["2nd prize at college tech fest for Line follower robot", "Solved 350+ problems on LeetCode"], projects)).toEqual([
      "Solved 350+ problems on LeetCode",
    ]);
  });
});

describe("claims the person did not make", () => {
  it("does not cut a sentence at St. or M.Sc.", () => {
    expect(sentences("I hold a BCA from St. Joseph's College. I have an M.Sc. Data Science degree.")).toEqual([
      "I hold a BCA from St. Joseph's College.",
      "I have an M.Sc. Data Science degree.",
    ]);
  });

  it("catches a skill level added to their words", () => {
    expect(addsLevel("Proficient in React.", "i know little react")).toBe(true);
    expect(addsLevel("Skilled in SQL.", "Skilled in SQL and Excel")).toBe(false);
  });

  it("catches a sentence that only claims to suit the job", () => {
    expect(CLAIMS_FIT.test("This background aligns with your need for integrations.")).toBe(true);
    expect(CLAIMS_FIT.test("This experience fits the team's focus on releases.")).toBe(true);
    expect(CLAIMS_FIT.test("I built a matching service in Go.")).toBe(false);
  });
});

describe("what must not be lost on import", () => {
  it("finds a project's tools at its own entry, not at an earlier mention", () => {
    const cv = `Creator of MealMate.\n${"x".repeat(700)}\nPROJECTS\nMealMate\nBuilt with React and Firebase.`;
    const [project] = toolsAsWritten([{ name: "MealMate", technologies: ["React", "Firebase", "Go"] }], cv);
    expect(project.technologies).toEqual(["React", "Firebase"]);
  });

  it("does not end a project at another project's name inside its sentence", () => {
    const cv = "PROJECTS\nMealMate\nPlans meals in React.\nPantryPal\nExtends MealMate with stock alerts. Built with Flask and Redis.";
    const read = [{ name: "MealMate", technologies: ["React"] }, { name: "PantryPal", technologies: ["Flask", "Redis"] }];
    expect(toolsAsWritten(read, cv).map(p => p.technologies)).toEqual([["React"], ["Flask", "Redis"]]);
  });

  it("keeps a win the project only says it was built for", () => {
    const projects = [{ name: "Route planner", description: "Built during Smart India Hackathon 2024 with React" }];
    expect(notInProjects(["Won Smart India Hackathon 2024"], projects)).toEqual(["Won Smart India Hackathon 2024"]);
    const told = [{ name: "Line follower robot", description: "winning 2nd prize at the tech fest" }];
    expect(notInProjects(["Won 2nd prize at the tech fest"], told)).toEqual([]);
  });
});
