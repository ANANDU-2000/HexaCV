import { beforeEach, describe, expect, it, vi } from "vitest";

const { setAdminClaim } = vi.hoisted(() => ({ setAdminClaim: vi.fn(async () => {}) }));
vi.mock("./_core/auth", () => ({ setAdminClaim, revokeSessions: vi.fn(), deleteAuthUser: vi.fn(), authenticateRequest: vi.fn() }));

import type { TrpcContext } from "./_core/context";
import { freshSession } from "./testing/session";
import { isAiPaused, setAiPaused } from "./apiKeyManager";
import * as db from "./db";
import { clearIndexCache, writeIndex, type IndexEntry } from "./jobs/jobIndex";
import { searchJobs } from "./jobs/search";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

const signUp = async (id: string, adminClaim = false) =>
  (await db.syncUser({ id, email: `${id}@example.test`, name: id, loginMethod: "password", adminClaim }))!;
const callerFor = (user: db.User | null) =>
  appRouter.createCaller({ user, session: freshSession(), req: { headers: {} }, res: {} } as unknown as TrpcContext);
const today = () => ({
  from: new Date(Date.now() - 86_400_000).toISOString(),
  to: new Date(Date.now() + 60_000).toISOString(),
});

let owner: db.User;
let asha: db.User;

beforeEach(async () => {
  resetStoreForTests();
  clearIndexCache();
  await setAiPaused(false);
  owner = await signUp("owner", true);
  asha = await signUp("asha");
});

describe("admin access", () => {
  it("refuses ordinary and signed-out callers on every route", async () => {
    for (const user of [asha, null]) {
      const admin = callerFor(user).admin;
      await expect(admin.overview(today())).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(admin.users({})).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(admin.audit()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(admin.keys()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(admin.setSuspended({ userId: "owner", suspended: true, reason: "test" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
  });

  it("never returns a key value", async () => {
    process.env.RAZORPAY_KEY_SECRET = "supersecretvalue123";
    const keys = await callerFor(owner).admin.keys();
    expect(JSON.stringify(keys)).not.toContain("secretvalue");
    expect(keys.find(k => k.keyName === "RAZORPAY_KEY_SECRET")?.isConfigured).toBe(true);
    delete process.env.RAZORPAY_KEY_SECRET;
  });

  it("does not probe variables outside the key list", async () => {
    process.env.NOT_A_LISTED_KEY = "value";
    await expect(callerFor(owner).admin.testKey({ keyName: "NOT_A_LISTED_KEY" })).resolves.toEqual({
      success: false,
      message: "Unknown key.",
    });
  });
});

describe("account actions", () => {
  it("suspends and reactivates, and logs both with the reason", async () => {
    const admin = callerFor(owner).admin;
    await admin.setSuspended({ userId: "asha", suspended: true, reason: "abuse report" });
    expect((await db.getUser("asha"))?.suspended).toBe(true);
    await admin.setSuspended({ userId: "asha", suspended: false, reason: "cleared" });
    expect((await db.getUser("asha"))?.suspended).toBe(false);

    const log = await admin.audit();
    expect(log.map(e => e.action)).toContain("user.suspend");
    expect(log.map(e => e.action)).toContain("user.reactivate");
    expect(log.find(e => e.action === "user.suspend")).toMatchObject({
      actor: "owner@example.test",
      target: "asha@example.test",
      reason: "abuse report",
    });
  });

  it("cannot suspend an admin or demote the last one", async () => {
    const admin = callerFor(owner).admin;
    await expect(admin.setSuspended({ userId: "owner", suspended: true, reason: "oops" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(admin.setUserRole({ userId: "owner", role: "user", reason: "oops" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(setAdminClaim).not.toHaveBeenCalled();
  });

  it("lists accounts with counts and no resume content", async () => {
    await db.createResume({
      id: "cv1",
      userId: "asha",
      title: "Private title",
      templateId: "classic-ats-blue",
      content: "private resume text",
    });
    const users = await callerFor(owner).admin.users({ email: "asha@example.test" });
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ resumes: 1, plan: "free" });
    expect(JSON.stringify(users)).not.toContain("private resume");
  });
});

describe("overview", () => {
  it("counts from stored records and shows where new users stop", async () => {
    await db.createResume({ id: "cv1", userId: "asha", title: "CV", templateId: "classic-ats-blue", content: "{}" });
    const now = new Date();
    const order = (id: string, status: string, userId = "asha") =>
      getStore().set("paymentOrders", id, { id, userId, status, amountPaise: 29900, createdAt: now });
    await order("o1", "verified");
    await order("o2", "failed");
    await order("o3", "refunded", "owner");

    const report = await callerFor(owner).admin.overview(today());
    expect(report.users).toMatchObject({ total: 2, new: 2, paying: 1, freeToPaidPercent: 50 });
    expect(report.payments).toMatchObject({
      revenuePaise: 29900,
      successful: 1,
      failed: 1,
      refunded: 1,
      refundedPaise: 29900,
      started: 3,
    });
    const step = (name: string) => report.funnel.find(s => s.step === name)?.users;
    expect(step("Created an account")).toBe(2);
    expect(step("Added a resume")).toBe(1);
    expect(step("Paid")).toBe(2);
    expect(step("Sent an email to an employer")).toBe(0);
  });

  it("refuses a range longer than a year", async () => {
    await expect(
      callerFor(owner).admin.overview({ from: "2020-01-01T00:00:00.000Z", to: "2026-01-01T00:00:00.000Z" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("listings and switches", () => {
  const id = "a".repeat(32);
  const entry = {
    id,
    title: "Junior developer",
    company: "Acme",
    location: "Pune",
    source: "Lever",
    applyUrl: "https://example.test/job",
    hidden: false,
  } as unknown as IndexEntry;

  it("removes a listing from search and restores it", async () => {
    await writeIndex([entry]);
    const admin = callerFor(owner).admin;
    await admin.setListingRemoved({ id, removed: true });
    expect((await admin.listings({ q: "acme" })).jobs[0]).toMatchObject({ removed: true });
    expect((await searchJobs({ techOnly: false, earlyCareer: false }, null)).total).toBe(0);
    await admin.setListingRemoved({ id, removed: false });
    expect((await admin.listings({ q: "acme" })).jobs[0]).toMatchObject({ removed: false });
  });

  it("pauses AI for everyone and logs it", async () => {
    await callerFor(owner).admin.setAiPaused({ paused: true });
    expect(isAiPaused()).toBe(true);
    await expect(callerFor(asha).resume.parse({ filename: "cv.txt", base64: btoa("hello") })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect((await callerFor(owner).admin.audit())[0].action).toBe("ai.pause");
    await setAiPaused(false);
  });

  it("reports health without failing on an empty database", async () => {
    const checks = await callerFor(owner).admin.health();
    expect(checks.find(c => c.name === "Job refresh")?.state).toBe("fail");
    expect(checks.find(c => c.name === "Admins")?.state).toBe("ok");
  });
});

describe("applications and email for admins", () => {
  it("lists who and what, without the address or the message", async () => {
    const stamp = new Date().toISOString();
    await getStore().set("automationQueue", "q1", {
      id: "q1", userId: "asha", company: "Acme", title: "Developer", to: "hr@acme.test", test: false,
      status: "sent", scheduledAt: stamp, sentAt: stamp, updatedAt: stamp,
    });
    await getStore().set("applications", "a1", {
      id: "a1", userId: "asha", status: "applied", createdAt: stamp,
      job: { title: "Developer", company: "Acme" }, email: { subject: "Secret subject", body: "Secret body" },
    });
    await expect(callerFor(asha).automation.admin.get()).rejects.toMatchObject({ code: "FORBIDDEN" });
    const result = await callerFor(owner).automation.admin.get();
    expect(result.emails).toHaveLength(1);
    expect(result.applications).toHaveLength(1);
    expect(JSON.stringify(result)).not.toMatch(/hr@acme|Secret/);
  });

  it("counts real and test sends apart, and groups why they failed without addresses", async () => {
    const stamp = new Date().toISOString();
    const old = new Date(Date.now() - 40 * 86_400_000).toISOString();
    const item = (id: string, over: Record<string, unknown>) =>
      getStore().set("automationQueue", id, {
        id, userId: "asha", company: "Acme", title: id, to: "hr@acme.test", test: false, status: "sent",
        scheduledAt: stamp, sentAt: stamp, updatedAt: stamp, error: null, ...over,
      });
    await item("sent", {});
    await item("bounced", { bouncedAt: stamp });
    await item("test", { test: true });
    await item("before", { sentAt: old, updatedAt: old });
    await item("failed", { status: "failed", sentAt: null, error: "Mailbox <hr@acme.test> refused it" });
    await item("again", { status: "failed", sentAt: null, error: "Mailbox <jobs@other.test> refused it" });
    await item("unsure", { status: "check", sentAt: null, error: "No answer" });
    await item("asking", { status: "confirm", sentAt: null });

    await expect(callerFor(asha).automation.admin.sends({ days: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const report = await callerFor(owner).automation.admin.sends({ days: 7 });
    expect(report).toMatchObject({
      accepted: 2, people: 1, failed: 2, unsure: 1, bounced: 1, asking: 1, waiting: 0, test: { accepted: 1, failed: 0 },
    });
    expect(report.reasons[0]).toEqual({ reason: "Mailbox <(address)> refused it", count: 2 });
    expect(JSON.stringify(report)).not.toContain("@");
    expect(JSON.stringify((await callerFor(owner).automation.admin.get()).problems)).not.toContain("@");
  });
});
