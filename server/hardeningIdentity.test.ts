/**
 * HX-02, 03, 06, 10, 11: sessions that can be ended, suspensions that survive
 * deletion, fresh sign-in for dangerous actions, and verified email for AI.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { setAdminClaim, revokeSessions } = vi.hoisted(() => ({
  setAdminClaim: vi.fn(async () => {}),
  revokeSessions: vi.fn(async () => {}),
}));
vi.mock("./_core/auth", () => ({ setAdminClaim, revokeSessions, deleteAuthUser: vi.fn(), authenticateRequest: vi.fn() }));

import { listAudit } from "./admin/audit";
import type { Session } from "./_core/auth";
import type { TrpcContext } from "./_core/context";
import { consumeBuildCredit, getUsage } from "./credits";
import * as db from "./db";
import { appRouter } from "./routers";
import { resetStoreForTests } from "./store";
import { assertQuotaAllowed } from "./usageTracker";
import { transcribe } from "./voice/transcribe";
import { freshSession } from "./testing/session";

const signUp = async (id: string, over: Partial<Parameters<typeof db.syncUser>[0]> = {}) =>
  (await db.syncUser({ id, email: `${id}@example.test`, name: id, loginMethod: "google.com", adminClaim: false, ...over }))!;
const callerFor = (user: db.User | null, session: Session | undefined = freshSession()) =>
  appRouter.createCaller({ user, session, req: { headers: {} }, res: {} } as unknown as TrpcContext);

let owner: db.User;
let asha: db.User;

beforeEach(async () => {
  resetStoreForTests();
  setAdminClaim.mockClear();
  revokeSessions.mockClear();
  owner = await signUp("owner", { adminClaim: true });
  asha = await signUp("asha");
});

describe("ended sessions", () => {
  it("refuses admin and account routes once the session is revoked", async () => {
    const revoked = freshSession({ isLive: async () => false });
    await expect(callerFor(owner, revoked).admin.users({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(callerFor(asha, revoked).account.export()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("refuses admin routes with no session at all", async () => {
    const caller = appRouter.createCaller({ user: owner, req: { headers: {} }, res: {} } as unknown as TrpcContext);
    await expect(caller.admin.users({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("ends sessions when someone is suspended or changes role", async () => {
    await callerFor(owner).admin.setSuspended({ userId: "asha", suspended: true, reason: "abuse" });
    await callerFor(owner).admin.setUserRole({ userId: "asha", role: "user", reason: "check" });
    expect(revokeSessions.mock.calls).toEqual([["asha"], ["asha"]]);
  });
});

describe("dangerous actions need a fresh sign-in", () => {
  const old = freshSession({ authTime: Math.floor(Date.now() / 1000) - 3600 });

  it("refuses an hour-old sign-in, but still lets the admin look", async () => {
    const admin = callerFor(owner, old).admin;
    await expect(admin.users({})).resolves.toBeTruthy();
    for (const call of [
      () => admin.setUserRole({ userId: "asha", role: "admin", reason: "promote" }),
      () => admin.refundPayment({ paymentOrderId: "x", reason: "refund" }),
      () => admin.setConfigValue({ keyName: "AI_QUOTA_FREE", value: "1" }),
      () => admin.clearConfigValue({ keyName: "AI_QUOTA_FREE" }),
      () => callerFor(asha, old).account.delete({ confirm: "DELETE" }),
    ]) {
      await expect(call()).rejects.toMatchObject({ code: "FORBIDDEN", message: expect.stringContaining("Sign in again") });
    }
    expect(setAdminClaim).not.toHaveBeenCalled();
  });

  it("records key tests and looks at a customer's account", async () => {
    await callerFor(owner).admin.testKey({ keyName: "RAZORPAY_KEY_ID" });
    await callerFor(owner).admin.userActivity({ userId: "asha" });
    const actions = (await listAudit()).map(entry => entry.action);
    expect(actions).toEqual(expect.arrayContaining(["config.key.test", "user.view"]));
  });
});

describe("deleting and coming back", () => {
  const rejoin = () => signUp("asha-again", { email: "Asha@example.test" });

  it("keeps a suspension", async () => {
    await callerFor(owner).admin.setSuspended({ userId: "asha", suspended: true, reason: "abuse" });
    await callerFor((await db.getUser("asha"))!).account.delete({ confirm: "DELETE" });
    expect((await rejoin()).suspended).toBe(true);
  });

  it("forgets a suspension once an admin has lifted it", async () => {
    const leave = async (id: string) => callerFor((await db.getUser(id))!).account.delete({ confirm: "DELETE" });
    await callerFor(owner).admin.setSuspended({ userId: "asha", suspended: true, reason: "abuse" });
    await leave("asha");
    await rejoin();
    await callerFor(owner).admin.setSuspended({ userId: "asha-again", suspended: false, reason: "appeal" });
    await leave("asha-again");
    expect((await signUp("asha-third", { email: "asha@example.test" })).suspended).toBeFalsy();
  });

  it("does not hand out this month's free credits twice", async () => {
    const before = await getUsage("asha");
    await consumeBuildCredit("asha", "build-1");
    await callerFor(asha).account.delete({ confirm: "DELETE" });
    await rejoin();
    expect((await getUsage("asha-again")).remaining).toBe(before.remaining - 1);
  });
});

describe("new password accounts confirm their email before AI", () => {
  const input = { jobDescription: "Looking for a React engineer with payment experience." };

  it("refuses AI until the email is confirmed", async () => {
    const fresh = await signUp("new", { loginMethod: "password", emailVerified: false });
    await expect(callerFor(fresh).ai.analyzeJobDescription(input)).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("Confirm your email"),
    });
    const confirmed = await signUp("new", { loginMethod: "password", emailVerified: true });
    expect(confirmed.needsEmailCheck).toBeFalsy();
  });

  it("refuses every tracked and voice call, whatever the route", async () => {
    await signUp("new", { loginMethod: "password", emailVerified: false });
    const refused = { message: expect.stringContaining("Confirm your email") };
    await expect(assertQuotaAllowed({ userId: "new" })).rejects.toMatchObject(refused);
    await expect(transcribe("new", "answer" as never, "AAAA")).rejects.toMatchObject(refused);
    await expect(assertQuotaAllowed({ userId: "asha" })).resolves.toBeTruthy();
  });

  it("leaves accounts that already existed alone", async () => {
    await signUp("old", { loginMethod: "password" });
    expect((await signUp("old", { loginMethod: "password", emailVerified: false })).needsEmailCheck).toBeFalsy();
  });
});

describe("the last admin", () => {
  it("does not count a suspended admin", async () => {
    await signUp("second", { adminClaim: true });
    await db.setUserSuspended("second", true);
    await expect(callerFor(owner).admin.setUserRole({ userId: "owner", role: "user", reason: "leaving" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("every admin route", () => {
  const routes = Object.keys(appRouter._def.procedures).filter(path => path.startsWith("admin."));

  it.each([
    ["someone signed out", () => null],
    ["a normal user", () => asha],
    ["a suspended admin", () => ({ ...owner, suspended: true })],
  ] as const)("refuses %s", async (_who, who) => {
    expect(routes.length).toBeGreaterThan(20);
    const caller = callerFor(who()) as unknown as Record<string, Record<string, (input: object) => Promise<unknown>>>;
    for (const route of routes) {
      await expect(caller.admin![route.slice("admin.".length)]!({}), route).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("refuses an admin whose access was ended, on their next request", async () => {
    await signUp("second", { adminClaim: true });
    await callerFor(owner).admin.setUserRole({ userId: "second", role: "user", reason: "left" });
    const next = await signUp("second", { adminClaim: true });
    await expect(callerFor(next).admin.users({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
