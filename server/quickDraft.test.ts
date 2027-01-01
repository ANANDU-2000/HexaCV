import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const ask = vi.hoisted(() => vi.fn());
vi.mock("./usageTracker", async original => ({ ...(await original<object>()), trackedInvokeLLM: ask }));

import { createApplication, getApplication } from "./applications/store";
import { composeEmail } from "./applications/email";
import { writeQuickDraft } from "./applications/quickDraft";
import * as db from "./db";
import { getStore, resetStoreForTests } from "./store";

afterAll(() => vi.restoreAllMocks());

const SUMMARY = "Computer science graduate who builds web apps in React and Node.js.";
const BETTER = "Builds web apps in React and Node.js. Computer science graduate.";
const cv = (summary: string) =>
  JSON.stringify({
    sections: [
      { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Meera Das", email: "m@example.com", links: [] } } },
      ...(summary ? [{ id: "sum", type: "summary", order: 2, visible: true, content: { summary } }] : []),
      { id: "s", type: "skills", order: 3, visible: true, content: { skills: [{ category: "Web", skills: ["CSS", "React", "Node.js"] }] } },
      { id: "x", type: "experience", order: 4, visible: true, content: { experiences: [{ id: "e1", role: "Intern", company: "Zenith Labs", startDate: "2026-01", endDate: "2026-06", description: ["Built React components for a dashboard"] }] } },
    ],
  });
const answer = (content: string) => ({ choices: [{ message: { content } }] });
let written = BETTER;
let findings: object[] = [];
const stages = () => ask.mock.calls.map(c => c[0]);
const apply = async (title: string, company: string) => {
  const id = await createApplication("meera", { resumeId: "cv1", job: { title, company, location: "Kochi", applyUrl: null, description: "We need React and Node.js. ".repeat(6) } });
  return writeQuickDraft("meera", id);
};
const summaryOf = (app: Awaited<ReturnType<typeof apply>>) => app.changes.find(c => c.kind === "summary")?.after[0];

beforeEach(async () => {
  resetStoreForTests();
  written = BETTER;
  findings = [];
  ask.mockReset();
  ask.mockImplementation(async (stage: string) => (stage === "target" ? answer(JSON.stringify({ findings, questions: [] })) : answer(written)));
  await db.syncUser({ id: "meera", email: "m@example.com", name: "Meera Das", loginMethod: "password" } as Parameters<typeof db.syncUser>[0]);
  await db.createResume({ id: "cv1", userId: "meera", title: "CV", templateId: "classic-ats-blue", content: cv(SUMMARY), jobDescriptionId: null });
});

describe("the CV Auto Apply fits on its own", () => {
  it("writes one summary for a line of work and uses it again", async () => {
    const first = await apply("React Developer", "Acme");
    expect(summaryOf(first)).toBe(BETTER);
    expect(stages()).toEqual(["application_tailor", "target"]);
    const second = await apply("Software Engineer", "Zoho");
    expect(summaryOf(second)).toBe(BETTER);
    expect(stages()).toHaveLength(2);
    expect(second.draftedAt).toBeTruthy();
    // The full rewrite is still there to ask for.
    expect(second.draftCount).toBe(0);
  });

  it("writes another for another line of work, and again when the CV changes", async () => {
    await apply("React Developer", "Acme");
    await apply("Data Analyst", "Acme");
    expect(stages()).toHaveLength(4);
    await db.updateResume("cv1", "meera", { content: cv(`${SUMMARY} Based in Kochi.`) });
    written = `${BETTER} Based in Kochi.`;
    expect(summaryOf(await apply("Web Developer", "Ust"))).toBe(written);
    expect(stages()).toHaveLength(6);
  });

  it("keeps the person's own summary when the new one adds something, and doesn't pay to try again", async () => {
    written = "Builds web apps in React, Node.js and Kubernetes with 5 years of experience.";
    expect(summaryOf(await apply("React Developer", "Acme"))).toBeUndefined();
    await apply("Web Developer", "Zoho");
    expect(stages().filter(s => s === "application_tailor")).toHaveLength(1);
  });

  it("drops a summary the second reader faults", async () => {
    findings = [{ id: "summary:0", problem: "changed_meaning", note: "bigger" }];
    expect(summaryOf(await apply("React Developer", "Acme"))).toBeUndefined();
  });

  it("uses and keeps nothing that couldn't be checked", async () => {
    ask.mockImplementation(async (stage: string) => {
      if (stage === "target") throw new Error("down");
      return answer(written);
    });
    expect(summaryOf(await apply("React Developer", "Acme"))).toBeUndefined();
    expect(await getStore().get("roleSummaries", "meera_software")).toBeNull();
  });

  it("never uses a summary that names one employer for another", async () => {
    await db.updateResume("cv1", "meera", { content: cv(`${SUMMARY} Interned at Acme.`) });
    written = `${BETTER} Interned at Acme.`;
    await apply("React Developer", "Acme");
    expect(await getStore().get("roleSummaries", "meera_software")).toBeNull();
  });

  it("asks nothing of a model for a CV without a summary", async () => {
    await db.updateResume("cv1", "meera", { content: cv("") });
    const app = await apply("React Developer", "Acme");
    expect(ask).not.toHaveBeenCalled();
    expect(app.changes.map(c => c.kind)).toEqual(["skills"]);
  });

  it("leaves the application for later when AI is down", async () => {
    ask.mockRejectedValue(new Error("402"));
    await expect(apply("React Developer", "Acme")).rejects.toThrow(/tries again later/);
    const id = await createApplication("meera", { resumeId: "cv1", job: { title: "React Developer", company: "Zoho", location: "Kochi", applyUrl: null, description: "React ".repeat(30) } });
    const app = await getApplication("meera", id);
    expect(app.draftedAt).toBeNull();
    await expect(composeEmail(app, { useAi: true, orFail: true, opts: {} })).rejects.toThrow(/tries again later/);
    // Someone writing it by hand still gets the plain version to edit.
    expect((await composeEmail(app, { useAi: true, opts: {} })).source).toBe("template");
  });
});
