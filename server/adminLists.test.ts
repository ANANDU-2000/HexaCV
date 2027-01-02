import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./_core/auth", () => ({ setAdminClaim: vi.fn(async () => {}), revokeSessions: vi.fn(), deleteAuthUser: vi.fn(), authenticateRequest: vi.fn() }));

import { dayRange, istDay, shiftDay } from "@shared/adminMetrics";
import type { TrpcContext } from "./_core/context";
import { freshSession } from "./testing/session";
import { setAiPaused } from "./apiKeyManager";
import * as db from "./db";
import { clearIndexCache, writeIndex, type IndexEntry } from "./jobs/jobIndex";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

const signUp = async (id: string, adminClaim = false) =>
  (await db.syncUser({ id, email: `${id}@example.test`, name: id, loginMethod: "password", adminClaim }))!;
const adminFor = (user: db.User | null) =>
  appRouter.createCaller({ user, session: freshSession(), req: { headers: {} }, res: {} } as unknown as TrpcContext).admin;
const day = (ago: number) => shiftDay(istDay(new Date()), -ago);
/** Midday in India, that many days ago. */
const at = (ago: number) => new Date(Date.parse(dayRange(day(ago), day(ago)).from) + 12 * 3_600_000);
const order = (id: string, over: Record<string, unknown> = {}) =>
  getStore().set("paymentOrders", id, {
    id, userId: "asha", tier: "pro", status: "verified", amountPaise: 49900, currency: "INR", days: 30, credits: 60,
    razorpayOrderId: `order_${id}`, razorpayPaymentId: `pay_${id}`, createdAt: at(1), updatedAt: at(1), ...over,
  });

let owner: db.User;
let asha: db.User;

beforeEach(async () => {
  resetStoreForTests();
  clearIndexCache();
  owner = await signUp("owner", true);
  asha = await signUp("asha");
});

describe("access to the new lists", () => {
  it("refuses ordinary, signed-out and suspended admin callers", async () => {
    for (const user of [asha, null, { ...owner, suspended: true }]) {
      const admin = adminFor(user);
      for (const call of [
        admin.userList({}),
        admin.paymentList({}),
        admin.auditList({}),
        admin.product(dayRange(day(6), day(0))),
      ]) {
        await expect(call).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
    }
  });
});

describe("userList", () => {
  const give = (userId: string, tier: string, endDate: Date) =>
    getStore().set("subscriptions", userId, { userId, tier, endDate });

  it("finds by part of a name or email, and by state, role and live pass", async () => {
    await signUp("bilal");
    await db.setUserSuspended("bilal", true);
    await give("asha", "pro", new Date(Date.now() + 86_400_000));
    await give("bilal", "pro", new Date(Date.now() - 86_400_000));
    const admin = adminFor(owner);
    const ids = async (input: Parameters<typeof admin.userList>[0]) => (await admin.userList(input)).users.map(u => u.id).sort();
    expect(await ids({ q: "ASH" })).toEqual(["asha"]);
    expect(await ids({ status: "suspended" })).toEqual(["bilal"]);
    expect(await ids({ status: "active" })).toEqual(["asha", "owner"]);
    expect(await ids({ role: "admin" })).toEqual(["owner"]);
    expect(await ids({ plan: "pro" })).toEqual(["asha"]);
    expect(await ids({ plan: "free" })).toEqual(["bilal", "owner"]);
  });

  it("sorts, filters by the day someone joined, and pages", async () => {
    for (let i = 0; i < 30; i++) {
      const id = `u${String(i).padStart(2, "0")}`;
      await getStore().set("users", id, { ...asha, id, name: id, email: `${id}@example.test`, createdAt: at(10) });
    }
    const admin = adminFor(owner);
    const old = { ...dayRange(day(10), day(10)), sort: "name" as const, dir: "asc" as const };
    const first = await admin.userList(old);
    expect(first).toMatchObject({ total: 30, pages: 2, page: 1, capped: false });
    expect(first.users[0]!.id).toBe("u00");
    expect((await admin.userList({ ...old, page: 2 })).users).toHaveLength(5);
  });

  it("counts resumes without returning them", async () => {
    await db.createResume({ id: "cv1", userId: "asha", title: "Private title", templateId: "classic-ats-blue", content: "private text" });
    const result = await adminFor(owner).userList({ q: "asha" });
    expect(result.users[0]).toMatchObject({ resumes: 1, applications: 0, plan: "free" });
    const activity = await adminFor(owner).userActivity({ userId: "asha" });
    expect(activity).toMatchObject({ resumes: 1, profile: { email: "asha@example.test" }, ai: { calls: 0, spendUsd: 0 } });
    expect(JSON.stringify([result, activity])).not.toContain("rivate t");
  });
});

describe("paymentList", () => {
  beforeEach(async () => {
    await order("a");
    await order("b", { status: "refunded", amountPaise: 14900, tier: "starter", userId: "owner" });
    await order("c", { status: "pending" });
    await order("d", { status: "failed" });
    await order("old", { createdAt: at(20) });
  });

  it("sums the dates chosen and leaves pending out", async () => {
    const result = await adminFor(owner).paymentList(dayRange(day(6), day(0)));
    expect(result.total).toBe(4);
    expect(result.summary).toMatchObject({
      grossPaise: 64800, refundedPaise: 14900, netPaise: 49900, paid: 2, failed: 1, pending: 1, successPercent: 66.7,
    });
    expect(result.byDay).toEqual([{ date: day(1), netPaise: 49900, refundedPaise: 14900, paid: 2, failed: 1 }]);
    expect(result.byPlan.map(p => [p.tier, p.netPaise])).toEqual([["pro", 49900], ["starter", 0]]);
  });

  it("finds by person, reference and state, without changing the sums", async () => {
    const admin = adminFor(owner);
    expect((await admin.paymentList({ q: "owner@example" })).payments.map(p => p.id)).toEqual(["b"]);
    expect((await admin.paymentList({ q: "pay_old" })).payments.map(p => p.id)).toEqual(["old"]);
    const failed = await admin.paymentList({ status: "failed" });
    expect(failed.payments.map(p => p.id)).toEqual(["d"]);
    expect(failed.summary.netPaise).toBe(99800);
    expect((await admin.paymentList({ sort: "amountPaise", dir: "asc" })).payments[0]!.id).toBe("b");
  });
});

describe("overview compared with the period before", () => {
  it("splits the two periods and gives one row a day", async () => {
    await getStore().set("users", "before", { ...asha, id: "before", createdAt: at(8) });
    await order("now");
    await order("then", { createdAt: at(8), amountPaise: 14900 });
    await getStore().set("aiDaily", day(1), { calls: 3, spendUsd: 0.5 });
    await getStore().set("aiDaily", day(8), { calls: 1, spendUsd: 0.1 });
    const report = await adminFor(owner).overview(dayRange(day(6), day(0)));
    expect(report.users).toMatchObject({ total: 3, new: 2 });
    expect(report.previous).toMatchObject({ newUsers: 1, totalUsers: 1, money: { netPaise: 14900 }, ai: { calls: 1, spendUsd: 0.1 } });
    expect(report.ai).toEqual({ calls: 3, spendUsd: 0.5 });
    expect(report.series).toHaveLength(7);
    expect(report.series[5]).toMatchObject({
      date: day(1), previousDate: day(8), netPaise: 49900, previousNetPaise: 14900, previousNewUsers: 1, aiCalls: 3,
    });
    // Today alone is still running, and AI totals are kept by whole day.
    expect((await adminFor(owner).overview(dayRange(day(0), day(0)))).previous.ai).toBeNull();
  });
});

describe("product", () => {
  it("counts what was made, by day, with the period before", async () => {
    const save = (id: string, ago: number) => getStore().set("savedJobs", id, { userId: "asha", savedAt: at(ago).toISOString() });
    await save("s1", 1);
    await save("s2", 1);
    await save("s3", 8);
    const { days, measures } = await adminFor(owner).product(dayRange(day(6), day(0)));
    const saved = measures.find(m => m.key === "savedJobs")!;
    expect(saved).toMatchObject({ total: 2, people: 1, previous: 1 });
    expect(saved.days[days.indexOf(day(1))]).toBe(2);
  });
});

describe("audit and reasons", () => {
  const id = "a".repeat(32);

  it("filters by kind and words, and names people but not listings", async () => {
    await writeIndex([{ id, title: "Developer", company: "Acme", location: "Pune", source: "Lever", applyUrl: "https://example.test", hidden: false } as unknown as IndexEntry]);
    const admin = adminFor(owner);
    await admin.setListingRemoved({ id, removed: true, reason: "spam" });
    await admin.setSuspended({ userId: "asha", suspended: true, reason: "abuse report" });
    await admin.setAiPaused({ paused: true, reason: "cost spike" });
    await setAiPaused(false);

    expect((await admin.auditList({})).total).toBe(3);
    expect((await admin.auditList({ group: "jobs" })).entries[0]).toMatchObject({ action: "job.remove", target: id, reason: "spam" });
    expect((await admin.auditList({ group: "ai" })).entries[0]).toMatchObject({ reason: "cost spike" });
    expect((await admin.auditList({ q: "asha" })).entries[0]).toMatchObject({
      actor: "owner@example.test", target: "asha@example.test", action: "user.suspend",
    });
    expect((await admin.userActivity({ userId: "asha" })).audit).toHaveLength(1);
  });
});

describe("listings", () => {
  it("filters by source, place and state, and totals every listing", async () => {
    const entry = (letter: string, over: object) =>
      ({ id: letter.repeat(32), title: "Developer", company: "Acme", location: "Pune", source: "Lever", applyUrl: "https://example.test", hidden: false, ...over }) as unknown as IndexEntry;
    await writeIndex([entry("a", {}), entry("b", { hidden: true }), entry("c", { source: "Ashby", location: "Kochi, India" })]);
    const admin = adminFor(owner);
    await admin.setListingRemoved({ id: "a".repeat(32), removed: true });
    const all = await admin.listings({});
    expect(all.totals).toEqual({ shown: 1, duplicate: 1, removed: 1 });
    expect(all.sources).toEqual([{ name: "Lever", count: 2 }, { name: "Ashby", count: 1 }]);
    expect((await admin.listings({ location: "kochi" })).total).toBe(1);
    expect((await admin.listings({ source: "Lever", state: "duplicate" })).jobs.map(j => j.id)).toEqual(["b".repeat(32)]);
  });
});

describe("AI use by model", () => {
  it("splits each day's cost by model", async () => {
    const date = new Date().toISOString().slice(0, 10);
    const call = (id: string, model: string, costUsd: string, status = "success") =>
      getStore().set("aiUsage", id, { id, stage: "extract", status, model, costUsd, userId: "asha", day: date });
    await call("1", "google/x", "0.02");
    await call("2", "google/x", "0.01", "error");
    await call("3", "deepseek/y", "0.005");
    const report = await adminFor(owner).featureUsage({ days: 7 });
    expect(report.models.map(m => [m.model, m.calls, m.failed])).toEqual([["google/x", 2, 1], ["deepseek/y", 1, 0]]);
    expect(report.daily[0]!.byModel["google/x"]).toBeCloseTo(0.03);
  });
});
