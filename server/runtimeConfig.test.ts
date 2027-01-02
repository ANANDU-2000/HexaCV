import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";

const { setAdminClaim } = vi.hoisted(() => ({ setAdminClaim: vi.fn(async () => {}) }));
vi.mock("./_core/auth", () => ({ setAdminClaim, revokeSessions: vi.fn(), deleteAuthUser: vi.fn(), authenticateRequest: vi.fn() }));

import type { TrpcContext } from "./_core/context";
import { freshSession } from "./testing/session";
import {
  clearConfigValue,
  clearRuntimeConfigCache,
  getConfigBoolean,
  getConfigNumber,
  getConfigValue,
  listConfigEntries,
  loadRuntimeConfig,
  setConfigValue,
} from "./config/runtimeConfig";
import * as db from "./db";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

const callerFor = (user: db.User | null) =>
  appRouter.createCaller({ user, session: freshSession(), req: { headers: {} }, res: {} } as unknown as TrpcContext);

let owner: db.User;
let normalUser: db.User;
const origKey = process.env.TOKEN_ENCRYPTION_KEY;
const origOr = process.env.OPENROUTER_API_KEY;
const origLimit = process.env.AI_QUOTA_FREE;

beforeEach(async () => {
  resetStoreForTests();
  clearRuntimeConfigCache();
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.AI_QUOTA_FREE;
  owner = (await db.syncUser({ id: "owner", email: "owner@example.test", name: "Owner", loginMethod: "password", adminClaim: true }))!;
  normalUser = (await db.syncUser({ id: "user1", email: "u@example.test", name: "User", loginMethod: "password" }))!;
});

describe("runtimeConfig encrypted Firestore vault", () => {
  it("encrypts secrets at rest with AES-256-GCM and never returns plaintext", async () => {
    const secretVal = "sk-or-v1-super-private-token-9876";
    const entry = await setConfigValue("OPENROUTER_API_KEY", secretVal, "owner@example.test");

    expect(entry.isConfigured).toBe(true);
    expect(entry.source).toBe("db");
    expect(entry.value).toBeNull();
    expect(entry.maskedHint).toBe("••••9876");
    expect(JSON.stringify(entry)).not.toContain(secretVal);

    // Raw stored document must NOT contain plaintext.
    const rawDoc = await getStore().get<any>("config", "secrets");
    expect(JSON.stringify(rawDoc)).not.toContain(secretVal);
    expect(rawDoc.entries.OPENROUTER_API_KEY.sealed).toBeTruthy();

    // Effective runtime read returns decrypted value immediately.
    expect(getConfigValue("OPENROUTER_API_KEY")).toBe(secretVal);

    // Reloading from store decrypts cleanly.
    clearRuntimeConfigCache();
    await loadRuntimeConfig(true);
    expect(getConfigValue("OPENROUTER_API_KEY")).toBe(secretVal);
  });

  it("overrides process.env when set in DB, and falls back after clear", async () => {
    process.env.AI_QUOTA_FREE = "25";
    expect(getConfigNumber("AI_QUOTA_FREE", 20)).toBe(25);

    await setConfigValue("AI_QUOTA_FREE", "42", "owner@example.test");
    expect(getConfigNumber("AI_QUOTA_FREE", 20)).toBe(42);
    expect(listConfigEntries().find(e => e.keyName === "AI_QUOTA_FREE")?.source).toBe("db");

    const cleared = await clearConfigValue("AI_QUOTA_FREE");
    expect(cleared.source).toBe("env");
    expect(getConfigNumber("AI_QUOTA_FREE", 20)).toBe(25);
  });

  it("validates numbers, booleans and URLs and rejects empty secrets", async () => {
    await expect(setConfigValue("AI_QUOTA_FREE", "-5", "admin")).rejects.toThrow(/non-negative/);
    await expect(setConfigValue("RAZORPAY_LIVE", "maybe", "admin")).rejects.toThrow(/true or false/);
    await expect(setConfigValue("GOOGLE_REDIRECT_URI", "ftp://bad", "admin")).rejects.toThrow(/http or https/);
    await expect(setConfigValue("OPENROUTER_API_KEY", "   ", "admin")).rejects.toThrow(/empty/);

    await setConfigValue("RAZORPAY_LIVE", "true", "admin");
    expect(getConfigBoolean("RAZORPAY_LIVE")).toBe(true);
  });

  it("refuses saving secrets without TOKEN_ENCRYPTION_KEY", async () => {
    delete process.env.TOKEN_ENCRYPTION_KEY;
    await expect(setConfigValue("OPENROUTER_API_KEY", "sk-test-123456", "admin")).rejects.toThrow(/TOKEN_ENCRYPTION_KEY/);
  });

  it("blocks non-admins and never leaks secret values into audit log", async () => {
    const userAdmin = callerFor(normalUser).admin;
    await expect(userAdmin.configList()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(userAdmin.setConfigValue({ keyName: "OPENROUTER_API_KEY", value: "sk-x" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    const ownerAdmin = callerFor(owner).admin;
    const secretVal = "sk-or-v1-audit-secret-4321";
    await ownerAdmin.setConfigValue({ keyName: "OPENROUTER_API_KEY", value: secretVal });
    const list = await ownerAdmin.configList();
    expect(JSON.stringify(list)).not.toContain(secretVal);

    const audit = await ownerAdmin.audit();
    expect(JSON.stringify(audit)).not.toContain(secretVal);
    expect(audit.some(e => e.action === "config.secret.update")).toBe(true);
  });

  it("restores test env cleanly", () => {
    if (origKey !== undefined) process.env.TOKEN_ENCRYPTION_KEY = origKey;
    if (origOr !== undefined) process.env.OPENROUTER_API_KEY = origOr;
    if (origLimit !== undefined) process.env.AI_QUOTA_FREE = origLimit;
    expect(true).toBe(true);
  });
});
