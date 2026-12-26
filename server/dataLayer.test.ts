/** Data layer rules that protect accounts, credits and ownership. */
import { beforeEach, describe, expect, it } from "vitest";
import * as credits from "./credits";
import * as db from "./db";
import { createMemoryStore } from "./store/memory";
import { getStore, resetStoreForTests } from "./store";

beforeEach(() => resetStoreForTests());

const identity = (id: string, adminClaim = false) => ({
  id,
  email: `${id}@example.com`,
  name: "Test Person",
  loginMethod: "password",
  adminClaim,
});

describe("memory store follows Firestore rules", () => {
  it("applies no writes when a transaction throws", async () => {
    const store = createMemoryStore();
    await expect(
      store.transaction(async tx => {
        tx.set("things", "a", { n: 1 });
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
    expect(await store.get("things", "a")).toBeNull();
  });

  it("rejects a read after a write inside a transaction", async () => {
    const store = createMemoryStore();
    await expect(
      store.transaction(async tx => {
        tx.set("things", "a", { n: 1 });
        await tx.get("things", "b");
      })
    ).rejects.toThrow(/reads must come before writes/);
  });

  it("rejects ids Firestore would refuse", async () => {
    const store = createMemoryStore();
    await expect(store.get("things", "a/b")).rejects.toThrow(/Invalid/);
  });
});

describe("accounts", () => {
  it("creates a profile once, with the free monthly credits", async () => {
    await db.syncUser(identity("u1"));
    await db.syncUser(identity("u1"));
    expect((await credits.getUsage("u1")).remaining).toBe(2);
    expect((await db.getUser("u1"))?.role).toBe("user");
  });

  it("keeps a name the person edited", async () => {
    await db.syncUser(identity("u1"));
    await db.updateUserProfile("u1", { name: "New Name" });
    expect((await db.syncUser(identity("u1"))).name).toBe("New Name");
  });

  it("demotes at once, even while the old token still says admin", async () => {
    expect((await db.syncUser(identity("a1", true))).role).toBe("admin");
    await db.setUserRole("a1", "user");
    expect((await db.syncUser(identity("a1", true))).role).toBe("user");
    expect(await db.countAdmins()).toBe(0);
  });
});

describe("credits", () => {
  // The free monthly credits are switched off, so the ledger's own credits are what's counted.
  beforeEach(() => getStore().set("config", "plans", { free: { creditsPerMonth: 0 } }));

  it("lets only one of two concurrent builds spend the last credit", async () => {
    await credits.grantSignupFreeCredit("u1");
    const results = await Promise.all([
      credits.consumeBuildCredit("u1", "b1"),
      credits.consumeBuildCredit("u1", "b2"),
    ]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(await credits.getCreditBalance("u1")).toBe(0);
  });

  it("charges again when a released build is retried", async () => {
    await credits.grantSignupFreeCredit("u1");
    await credits.consumeBuildCredit("u1", "b1");
    await credits.releaseBuildCredit("u1", "b1");
    await credits.releaseBuildCredit("u1", "b1");
    expect(await credits.getCreditBalance("u1")).toBe(1);

    await credits.consumeBuildCredit("u1", "b1");
    expect(await credits.getCreditBalance("u1")).toBe(0);
  });
});

describe("ownership", () => {
  it("does not let another user change, restore or delete a record", async () => {
    await db.createResume({
      id: "r1",
      userId: "owner",
      title: "CV",
      templateId: "classic-ats-blue",
      content: "{}",
    });
    expect(await db.updateResume("r1", "other", { title: "x" })).toBeUndefined();
    expect(await db.deleteResume("r1", "other")).toBe(false);

    const backup = await db.saveCloudBackup("owner", "cover_letter", "A", "x");
    expect(await db.deleteCloudBackup(backup.id, "other")).toBe(false);
  });

  it("does not hand a converted guest session to a second account", async () => {
    await db.trackGuestSession("guest-1234", "device-1234");
    await db.convertGuestSession("guest-1234", "u1");
    const again = await db.convertGuestSession("guest-1234", "u2");
    expect(again?.convertedUserId).toBe("u1");
  });
});
