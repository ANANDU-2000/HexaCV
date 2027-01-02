import { beforeEach, describe, expect, it } from "vitest";
import { applicationStats } from "../shared/applicationStats";
import { adviseResume } from "../shared/resumeAdvice";
import { diffResumes } from "../shared/resumeDiff";
import { resumeSections } from "../shared/applications";
import { logUsage } from "./usageTracker";
import type { TrpcContext } from "./_core/context";
import { freshSession } from "./testing/session";
import * as db from "./db";
import { appRouter } from "./routers";
import { resetStoreForTests } from "./store";

const caller = (id: string) =>
  appRouter.createCaller({ user: { id, role: "user", name: "T", email: "t@example.test" }, req: {}, res: {} } as unknown as TrpcContext);

const content = (bullet: string) =>
  JSON.stringify({
    summary: "Developer.",
    experiences: [{ id: "e1", company: "Acme", role: "Intern", startDate: "2025-01", current: false, description: [bullet] }],
  });

beforeEach(async () => {
  resetStoreForTests();
  await db.createResume({ id: "r1", userId: "me", title: "Mine", templateId: "classic-ats-blue", content: content("Fixed bugs"), jobDescriptionId: null });
});

describe("resume versions", () => {
  it("restores an earlier version and keeps the current one", async () => {
    const me = caller("me");
    await me.resume.update({ id: "r1", content: content("Built pages") });
    await me.resume.update({ id: "r1", content: content("Built dashboards") });
    const [, first] = await me.resume.getHistory({ resumeId: "r1" });
    await me.resume.restoreVersion({ resumeId: "r1", versionId: first.id });
    expect((await me.resume.get({ id: "r1" })).content).toContain("Built pages");
    expect((await me.resume.getHistory({ resumeId: "r1" })).some(v => v.content.includes("Built dashboards"))).toBe(true);
    await expect(caller("other").resume.restoreVersion({ resumeId: "r1", versionId: first.id })).rejects.toThrow("not found");
    await expect(caller("other").resume.duplicate({ id: "r1", title: "Copy" })).rejects.toThrow("not found");
    expect((await me.resume.duplicate({ id: "r1", title: "For Acme" })).title).toBe("For Acme");
  });
  it("shows what changed and suggests without writing anything new", () => {
    const diff = diffResumes(content("Fixed bugs"), content("Built pages"));
    expect(diff).toEqual([{ section: "experience", added: ["Built pages"], removed: ["Fixed bugs"] }]);
    const advice = adviseResume(content("Responsible for bugs")).map(a => a.message).join(" ");
    expect(advice).toContain("could start with what you did");
    expect(advice).toContain("Leave it out if you don't");
  });
});

describe("application tracking", () => {
  it("keeps interview details, counts them, and saves a tailored resume for its owner only", async () => {
    const me = caller("me");
    const { id } = await me.applications.create({
      resumeId: "r1",
      job: { title: "Developer", company: "Globex", location: "Pune", applyUrl: "", description: "Build things." },
    });
    await me.applications.save({ id, status: "interview", interviewAt: "2027-01-05T10:30", outcomeNote: "Round one" });
    const stats = applicationStats(await me.applications.list(), "2026-12-26");
    expect(stats).toMatchObject({ total: 1, sent: 1, interviews: 1, interviewRate: 100 });
    expect(stats.upcoming[0].interviewAt).toBe("2027-01-05T10:30");
    const { resumeId } = await me.applications.saveAsResume({ id });
    expect((await me.resume.get({ id: resumeId })).title).toBe("Developer - Globex");
    await expect(caller("other").applications.saveAsResume({ id })).rejects.toThrow("not found");
  });
});

describe("admin usage", () => {
  it("counts calls by feature for admins only, with no content", async () => {
    await logUsage({ stage: "career_chat", provider: "p", model: "m", userId: "me", tokensIn: 1, tokensOut: 1, costUsd: 0.01, latencyMs: 1, status: "success" });
    await logUsage({ stage: "career_chat", provider: "p", model: "m", userId: "me", tokensIn: 0, tokensOut: 0, costUsd: 0, latencyMs: 1, status: "error" });
    await expect(caller("me").admin.featureUsage({ days: 7 })).rejects.toThrow();
    const admin = appRouter.createCaller({ user: { id: "boss", role: "admin" }, session: freshSession(), req: {}, res: {} } as unknown as TrpcContext);
    const report = await admin.admin.featureUsage({ days: 7 });
    expect(report.features).toEqual([{ stage: "career_chat", calls: 2, failed: 1, costUsd: 0.01, users: 1 }]);
    expect(JSON.stringify(report)).not.toContain("Fixed bugs");
  });

  it("adds up what each application's AI calls cost", async () => {
    const call = (stage: string, costUsd: number, applicationId?: string, status: "success" | "error" = "success") =>
      logUsage({ stage, provider: "p", model: "m", userId: "me", tokensIn: 1, tokensOut: 1, costUsd, latencyMs: 1, status, applicationId });
    await call("application_tailor", 0.004, "a1");
    await call("target", 0.001, "a1");
    await call("application_email", 0.001, "a2");
    await call("application_email", 0, "a3", "error");
    await call("application_email", 0.002);
    const admin = appRouter.createCaller({ user: { id: "boss", role: "admin" }, session: freshSession(), req: {}, res: {} } as unknown as TrpcContext);
    const { applications } = await admin.admin.featureUsage({ days: 7 });
    expect(applications).toMatchObject({ count: 2, unlinkedCalls: 1 });
    expect(applications.costUsd).toBeCloseTo(0.006);
    expect(applications.averageUsd).toBeCloseTo(0.003);
    expect(applications.highestUsd).toBeCloseTo(0.005);
  });
});

describe("Word export", () => {
  it("builds a real .docx", async () => {
    const { Packer } = await import("docx");
    const { resumeDocument } = await import("../client/src/lib/docxExport");
    const bytes = await Packer.toBuffer(resumeDocument(resumeSections(content("Built pages"))));
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
  });
});
