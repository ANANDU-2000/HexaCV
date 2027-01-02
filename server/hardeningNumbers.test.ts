/** Admin figures say when something is unknown or missing, instead of showing zero. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayRange, istDay } from "@shared/adminMetrics";
import { getHealth } from "./admin/health";
import { featureUsage, getOverview } from "./admin/reports";
import { getStore, resetStoreForTests } from "./store";
import { logUsage } from "./usageTracker";

beforeEach(() => resetStoreForTests());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const call = { stage: "jd_analyze", provider: "openrouter", model: "a/b", tokensIn: 1, tokensOut: 1, costUsd: 0.01, latencyMs: 5, status: "ok" as const };

describe("admin figures", () => {
  it("has no rate or average when there is nothing to divide by", async () => {
    const { from, to } = dayRange(istDay(new Date()), istDay(new Date()));
    expect((await getOverview(new Date(from), new Date(to))).users.freeToPaidPercent).toBeNull();
    expect((await featureUsage(7)).applications).toMatchObject({ averageUsd: null, averageCalls: null });
  });

  it("says when AI calls could not be recorded", async () => {
    expect((await featureUsage(7)).unrecorded).toBeNull();
    vi.spyOn(getStore(), "transaction").mockRejectedValueOnce(new Error("unavailable"));
    await logUsage(call);
    expect((await featureUsage(7)).unrecorded).toMatchObject({ count: 1 });
    expect((await getHealth()).find(check => check.name === "AI records")).toMatchObject({ state: "warn" });
  });

  it("says when the remaining AI credit can't be read", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "unit-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    expect((await getHealth()).find(check => check.name === "AI credit")).toMatchObject({ state: "warn", detail: expect.stringContaining("Couldn't read") });
  });
});
