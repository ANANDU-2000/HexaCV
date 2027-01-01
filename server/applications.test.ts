import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyChanges, mergeContent, resumeSections } from "@shared/applications";
import type { TrpcContext } from "./_core/context";
import { appendCredit, getCreditBalance } from "./credits";
import * as db from "./db";
import { getStore, resetStoreForTests } from "./store";
import { isSafeRewrite } from "./applications/guard";
import { writeDraft } from "./applications/draftService";
import { patchApplication } from "./applications/store";
import { appRouter } from "./routers";

const llm = vi.hoisted(() => vi.fn());
vi.mock("./usageTracker", async original => ({
  ...(await original<typeof import("./usageTracker")>()),
  trackedInvokeLLM: llm,
}));

const reply = (body: unknown) => ({ choices: [{ message: { content: JSON.stringify(body) } }] });

/** The cover letter call fails; only the tailoring call answers. */
const tailoring = (body: unknown) =>
  llm.mockImplementation(async (stage: string) => {
    if (stage === "target" && reviewing) return { choices: [{ message: { content: '{"findings":[],"questions":[]}' } }] } as any;
    if (stage !== "application_tailor") throw new Error("letter unavailable");
    return reply(body);
  });

const resume = {
  header: { name: "Asha Test", email: "asha@example.test", phone: "9999999999" },
  summary: "Junior developer who builds web apps with React and SQL.",
  skills: [
    { category: "Tools", skills: ["Git", "Figma"] },
    { category: "Code", skills: ["JavaScript", "React", "SQL"] },
  ],
  experiences: [
    {
      id: "e1",
      company: "Acme",
      role: "Intern",
      startDate: "2025-01",
      current: false,
      description: ["Built a dashboard in React for the sales team", "Fixed bugs reported by users"],
    },
  ],
  projects: [],
  educations: [],
  certifications: [],
};

const good = {
  summary: "Junior developer who builds React and SQL web apps.",
  experiences: [
    {
      id: "e1",
      bullets: [
        "Built a React dashboard used by the sales team",
        "Fixed 40 bugs reported by users with Kubernetes",
      ],
    },
  ],
  projects: [],
  answers: [{ answer: "I built a dashboard in React during my internship." }],
};

const job = {
  title: "Frontend Developer",
  company: "Globex",
  location: "Pune",
  applyUrl: "https://globex.example.com/jobs/1",
  description: "We need a frontend developer with React, JavaScript and Kubernetes to build our dashboards.",
};

const caller = (id: string) =>
  appRouter.createCaller({
    user: { id, role: "user", name: "T", email: "t@example.test" },
    req: {},
    res: {},
  } as unknown as TrpcContext);

async function setUp(credits = 1) {
  await db.createResume({
    id: "r1",
    userId: "me",
    title: "My resume",
    templateId: "classic-ats-blue",
    content: JSON.stringify({ sections: resumeSections(JSON.stringify(resume)) }),
  });
  if (credits) {
    await appendCredit({ userId: "me", delta: credits, reason: "admin_grant", idempotencyKey: "test" });
  }
  const me = caller("me");
  const { id } = await me.applications.create({ resumeId: "r1", job });
  return { me, id };
}

let reviewing = true;

beforeEach(() => {
  reviewing = true;
  resetStoreForTests();
  llm.mockReset();
});

describe("keeping rewrites honest", () => {
  const check = (old: string, next: string) => isSafeRewrite(old, next, old, `${old} Acme`);
  const old = "Built a dashboard in React for the sales team";

  it("accepts a rephrase and rejects anything new", () => {
    expect(check(old, "Built a React dashboard for the sales team")).toBe(true);
    expect(check(old, "Built a React dashboard for a sales team of 12")).toBe(false);
    expect(check(old, "Built a React and Kubernetes dashboard for the sales team")).toBe(false);
    expect(check(old, "Built a React dashboard for the sales team at Google")).toBe(false);
    expect(check(old, "Managed hiring")).toBe(false);
  });
});

describe("applications", () => {
  // The free monthly credits are switched off, so the ledger's own credits are what's counted.
  beforeEach(() => getStore().set("config", "plans", { free: { creditsPerMonth: 0 } }));

  it("drafts once per credit, keeps only supported lines and lets the person choose", async () => {
    const { me, id } = await setUp();
    const before = await me.applications.get({ id });
    expect(before.skills).toEqual({
      matched: expect.arrayContaining(["React", "JavaScript"]),
      missing: ["Kubernetes"],
    });

    tailoring(good);
    const drafted = await me.applications.draft({ id, questions: ["Why you?"] });
    expect(await getCreditBalance("me")).toBe(0);
    const change = drafted.application.changes.find(c => c.id === "experience:e1")!;
    expect(change.after).toEqual([
      "Built a React dashboard used by the sales team",
      "Fixed bugs reported by users",
    ]);
    expect(drafted.application.changes.map(c => c.id)).toContain("skills");
    expect(drafted.application.answers[0].answer).toContain("dashboard");
    expect(drafted.draftsLeft).toBe(2);

    // The second draft is free.
    await me.applications.draft({ id, questions: [] });
    expect(await getCreditBalance("me")).toBe(0);

    const saved = await me.applications.save({ id, accepted: { "experience:e1": false }, status: "applied" });
    expect(saved.application.appliedAt).not.toBeNull();
    const content = mergeContent(applyChanges(saved.application.sections, saved.application.changes, ["React"]));
    expect(content.experiences![0].description[0]).toBe(resume.experiences[0].description[0]);
    expect(content.summary).toBe(good.summary);
    expect(content.skills![0].skills[0]).toBe("React");
  });

  it("keeps the CV's design, and gives the default to applications from before there was a choice", async () => {
    const { me } = await setUp();
    await db.updateResume("r1", "me", { templateId: "modern" });
    const { id } = await me.applications.create({ resumeId: "r1", job });
    expect((await me.applications.get({ id })).application.templateId).toBe("modern");
    const kept = await me.applications.saveAsResume({ id });
    expect((await db.getResume(kept.resumeId))?.templateId).toBe("modern");

    await patchApplication("me", id, () => ({ templateId: undefined }));
    const older = await me.applications.saveAsResume({ id });
    expect((await db.getResume(older.resumeId))?.templateId).toBe("classic-ats-blue");
  });

  it("switches rewording off when the second check can't run", async () => {
    const { me, id } = await setUp();
    tailoring(good);
    reviewing = false;
    const { application } = await me.applications.draft({ id, questions: [] });
    expect(application.unchecked).toBe(true);
    expect(application.changes.filter(c => c.kind !== "skills").map(c => c.accepted)).not.toContain(true);
  });

  it("writes a plain email again after the draft works, unless the person changed it", async () => {
    const { me, id } = await setUp();
    const plain = await me.applications.writeEmail({ id });
    expect(plain.application.email?.source).toBe("template");
    await me.applications.save({ id, email: { subject: "Mine", body: "My own words" } });
    tailoring(good);
    await me.applications.draft({ id, questions: [] });
    const kept = await me.applications.writeEmail({ id });
    expect(kept.application.email?.body).toBe("My own words");
  });

  it("charges nothing to write one that HexaCV itself failed to write", async () => {
    const { me, id } = await setUp(0);
    llm.mockRejectedValue(new Error("model down"));
    await expect(writeDraft("me", id, [], { chargeCredit: false })).rejects.toThrow("Couldn't write the draft");
    expect((await me.applications.get({ id })).freeRetry).toBe(true);
    tailoring(good);
    await me.applications.draft({ id, questions: [] });
    expect(await getCreditBalance("me")).toBe(0);
  });

  it("gives the credit back when drafting fails, and asks for one when there is none", async () => {
    const { me, id } = await setUp();
    llm.mockRejectedValue(new Error("model down"));
    await expect(me.applications.draft({ id, questions: [] })).rejects.toThrow("no credit was used");
    expect(await getCreditBalance("me")).toBe(1);

    // The lock is released, so trying again works.
    tailoring(good);
    await me.applications.draft({ id, questions: [] });
    expect(await getCreditBalance("me")).toBe(0);

    const second = await me.applications.create({ resumeId: "r1", job });
    await expect(me.applications.draft({ id: second.id, questions: [] })).rejects.toMatchObject({
      code: "PAYMENT_REQUIRED",
    });
  });

  it("keeps each person's applications private and refuses unsafe links", async () => {
    const { me, id } = await setUp(0);
    const other = caller("other");
    await expect(other.applications.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(other.applications.save({ id, notes: "x" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(other.applications.remove({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(other.applications.create({ resumeId: "r1", job })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await other.applications.list()).toEqual([]);
    await expect(
      me.applications.create({ resumeId: "r1", job: { ...job, applyUrl: "javascript:alert(1)" } })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await me.applications.list()).toHaveLength(1);
  });
});
