import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteAuthUser } = vi.hoisted(() => ({ deleteAuthUser: vi.fn(async (_uid: string) => {}) }));
vi.mock("./_core/auth", () => ({ deleteAuthUser, setAdminClaim: vi.fn(), authenticateRequest: vi.fn() }));

import type { TrpcContext } from "./_core/context";
import { listAudit } from "./admin/audit";
import * as db from "./db";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

async function signUp(id: string, adminClaim = false) {
  const user = await db.syncUser({ id, email: `${id}@example.test`, name: id, loginMethod: "password", adminClaim });
  return user!;
}
const callerFor = (user: db.User) =>
  appRouter.createCaller({ user, req: { headers: {} }, res: {} } as unknown as TrpcContext);

/** One record of every kind a person can own. */
async function seed(userId: string) {
  const store = getStore();
  await db.createResume({ id: `${userId}-cv`, userId, title: "CV", templateId: "classic-ats-blue", content: "{}" });
  await db.saveResumeHistory(userId, `${userId}-cv`, "CV", "classic-ats-blue", "{}");
  await store.set("applications", `${userId}_job1`, { id: `${userId}_job1`, userId });
  await store.set("creditCharges", `${userId}_job1`, { charged: true });
  await store.set("savedJobs", `${userId}_job1`, { userId, jobId: "job1" });
  await store.set("careerProfiles", userId, { userId, skills: ["react"] });
  await store.set("usage", `${userId}_${new Date().toISOString().slice(0, 7)}`, { used: 1 });
  await store.set("subscriptions", userId, { userId, tier: "pro" });
  await db.createSupportTicket(userId, "Help", "Something broke");
  await store.set("aiUsage", `${userId}-call`, { id: `${userId}-call`, userId, costUsd: "0.01" });
  await store.set("paymentOrders", `order_${userId}`, { id: `p-${userId}`, userId, status: "verified" });
}

beforeEach(() => {
  resetStoreForTests();
  deleteAuthUser.mockClear();
});

describe("account export", () => {
  it("contains only the caller's records", async () => {
    const asha = await signUp("asha");
    await signUp("ravi");
    await seed("asha");
    await seed("ravi");

    const data = (await callerFor(asha).account.export()) as Record<string, unknown>;
    expect(data.resumes).toHaveLength(1);
    expect(data.applications).toHaveLength(1);
    expect(data.payments).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("ravi");
  });
});

describe("account deletion", () => {
  it("removes the person's records and keeps the payment record", async () => {
    const asha = await signUp("asha");
    await signUp("ravi");
    await seed("asha");
    await seed("ravi");

    await callerFor(asha).account.delete({ confirm: "DELETE" });

    const store = getStore();
    for (const collection of ["resumes", "resumeHistory", "applications", "savedJobs", "supportTickets"]) {
      expect(await store.count(collection, [["userId", "==", "asha"]])).toBe(0);
      expect(await store.count(collection, [["userId", "==", "ravi"]])).toBe(1);
    }
    for (const collection of ["users", "careerProfiles", "subscriptions"]) {
      expect(await store.get(collection, "asha")).toBeNull();
    }
    expect(await store.get("creditCharges", "asha_job1")).toBeNull();
    expect(await store.get("usage", `asha_${new Date().toISOString().slice(0, 7)}`)).toBeNull();
    expect(await store.get("aiUsage", "asha-call")).toMatchObject({ userId: null });
    expect(await store.get("paymentOrders", "order_asha")).not.toBeNull();
    expect(deleteAuthUser).toHaveBeenCalledWith("asha");
    expect((await listAudit())[0]).toMatchObject({ action: "account.delete", targetId: "asha" });
  });

  it("does not let an old token recreate the account", async () => {
    const asha = await signUp("asha");
    await callerFor(asha).account.delete({ confirm: "DELETE" });
    expect(await db.syncUser({ id: "asha", email: null, name: null, loginMethod: null, adminClaim: false })).toBeNull();
    expect(await getStore().get("users", "asha")).toBeNull();
  });

  it("keeps the last admin", async () => {
    const owner = await signUp("owner", true);
    await expect(callerFor(owner).account.delete({ confirm: "DELETE" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(await getStore().get("users", "owner")).not.toBeNull();
  });

  it("needs the word DELETE", async () => {
    const asha = await signUp("asha");
    await expect(callerFor(asha).account.delete({ confirm: "yes" as "DELETE" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("suspended accounts", () => {
  it("can export their data but do nothing else", async () => {
    const asha = { ...(await signUp("asha")), suspended: true };
    await expect(callerFor(asha).resume.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(callerFor(asha).account.export()).resolves.toBeTruthy();
  });
});
