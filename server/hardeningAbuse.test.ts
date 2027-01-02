/**
 * HX-01, HX-07, HX-12: limits that hold when a caller forges their address,
 * batches calls, or keeps spending past the daily ceiling.
 */
import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JSON_BODY_LIMIT, jsonBody } from "./middleware/bodyLimit";
import { configureSecurity, MAX_BATCH, userLimited } from "./middleware/security";
import { getStore, resetStoreForTests } from "./store";

const llm = vi.hoisted(() => vi.fn());
vi.mock("./_core/llm", () => ({ invokeLLM: llm }));

import { trackedInvokeLLM } from "./usageTracker";

const ask = () => ({ messages: [{ role: "user" as const, content: "hi" }] });

beforeEach(() => {
  resetStoreForTests();
  llm.mockReset();
  llm.mockResolvedValue({ id: "1", created: 0, model: "m", choices: [], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2, cost: 0 } });
  delete process.env.AI_QUOTA_GUEST_TOTAL;
  delete process.env.AI_DAILY_SPEND_CEILING_USD;
});

async function status(path: string, bytes = 10): Promise<number> {
  const app = express();
  configureSecurity(app);
  app.use("/api", jsonBody());
  app.use((_req, res) => res.sendStatus(200));
  app.use((error: { status?: number }, _req: unknown, res: express.Response, _next: unknown) => {
    res.sendStatus(error.status ?? 500);
  });
  const server = app.listen(0);
  try {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ a: "x".repeat(bytes) }),
    });
    return response.status;
  } finally {
    server.close();
  }
}

describe("signed-in limits follow the account, not the address", () => {
  it("stops one account however many addresses it uses", () => {
    const allowed = Array.from({ length: 25 }, () => !userLimited("user-limit-test", "jobs.explain"));
    expect(allowed.filter(Boolean)).toHaveLength(20);
    expect(userLimited("someone-else", "jobs.explain")).toBe(false);
  });
});

describe("guest AI has a total for the day", () => {
  it("holds when every call claims a new address", async () => {
    process.env.AI_QUOTA_GUEST_TOTAL = "3";
    for (let i = 0; i < 3; i++) await trackedInvokeLLM("parse", ask(), { guestKey: `ip:10.0.0.${i}` });
    await expect(trackedInvokeLLM("parse", ask(), { guestKey: "ip:10.0.0.99" })).rejects.toThrow(/limit/i);
    expect(llm).toHaveBeenCalledTimes(3);
    await expect(trackedInvokeLLM("parse", ask(), { userId: "signed-in" })).resolves.toBeDefined();
  });
});

describe("daily spend ceiling", () => {
  it("stops all calls at twice the ceiling", async () => {
    process.env.AI_DAILY_SPEND_CEILING_USD = "1";
    const today = new Date().toISOString().slice(0, 10);
    await getStore().set("aiDaily", today, { calls: 1, spendUsd: 2, spendByModel: {} });
    await expect(trackedInvokeLLM("parse", ask(), { userId: "u" })).rejects.toThrow(/limit/i);
    expect(llm).not.toHaveBeenCalled();
  });
});

describe("batched requests", () => {
  it(`refuses more than ${MAX_BATCH} calls in one request`, async () => {
    const path = (n: number) => `/api/trpc/${Array(n).fill("system.health").join(",")}`;
    expect(await status(path(MAX_BATCH))).toBe(200);
    expect(await status(path(MAX_BATCH + 1))).toBe(413);
  });

  it("allows the large upload body only for a single upload call", async () => {
    expect(await status("/api/trpc/resume.parse", JSON_BODY_LIMIT)).toBe(200);
    expect(await status("/api/trpc/support.create,resume.parse", JSON_BODY_LIMIT)).toBe(413);
  });
});
