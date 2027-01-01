import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApplication } from "./applications/store";
import { buildFollowUpDraft, evaluateFollowUp, sendFollowUpEmail } from "./automation/followUp";
import { buildMime } from "./gmail/mime";
import { seal } from "./gmail/crypto";
import { getStore, resetStoreForTests } from "./store";
import { isCircuitTrippingError } from "./usageTracker";
import { ENV } from "./_core/env";
import { invokeLLM } from "./_core/llm";

describe("OpenRouter max_tokens fix & 402 circuit handling", () => {
  it("defaults payload.max_tokens to 4096 so OpenRouter never reserves 65536", async () => {
    const prevKey = ENV.openrouterApiKey;
    ENV.openrouterApiKey = "sk-test-key";
    let bodySent: any = null;
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      bodySent = JSON.parse(String(init?.body));
      return new Response(
        JSON.stringify({
          id: "gen-1",
          created: 1,
          model: "test-model",
          choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }],
        })
      );
    });
    try {
      await invokeLLM({ messages: [{ role: "user", content: "hi" }] });
      expect(bodySent.max_tokens).toBe(4096);
    } finally {
      spy.mockRestore();
      ENV.openrouterApiKey = prevKey;
    }
  });

  it("does not trip model circuit breaker on 402 Payment Required", () => {
    expect(isCircuitTrippingError(new Error("LLM invoke failed: 402 Payment Required"))).toBe(false);
    expect(isCircuitTrippingError(new Error("LLM invoke failed: 503 Service Unavailable"))).toBe(true);
  });
});

describe("MIME plain-text support (follow-ups)", () => {
  it("builds a clean text/plain message without multipart when no attachment is passed", () => {
    const mime = buildMime({
      from: "me@gmail.com",
      to: "careers@company.in",
      subject: "Re: Business Analyst",
      body: "Hello Hiring Team,\nFollowing up.",
    });
    expect(mime).toContain('Content-Type: text/plain; charset="UTF-8"');
    expect(mime).not.toContain("multipart/mixed");
    expect(mime).not.toContain("Content-Disposition: attachment");
  });
});

describe("M4 — Manual follow-up email drafts & Gmail send", () => {
  beforeEach(async () => {
    process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    process.env.GOOGLE_CLIENT_ID = "test-cid";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    process.env.GOOGLE_REDIRECT_URI = "https://hexacv.online/api/gmail/callback";
    resetStoreForTests();
    await getStore().set("config", "automation", {
      enabled: true,
      requirePaid: false,
      forceSafeMode: false,
      maxDailyLimit: 20,
      maxWeeklyLimit: 100,
      maxMonthlyLimit: 300,
      delayMinutes: 15,
      maxAgeDays: 30,
      emailInstructions: "",
    });
    await getStore().set("resumes", "r1", {
      id: "r1",
      userId: "u1",
      title: "Aarav CV",
      content: JSON.stringify([
        { id: "s1", type: "header", title: "Header", order: 0, content: { header: { name: "Aarav Nair", email: "a@example.com", phone: "", location: "Bengaluru", links: [] } } },
      ]),
      updatedAt: new Date().toISOString(),
    });
    await getStore().set("gmailConnections", "u1", {
      userId: "u1",
      email: "aarav@gmail.com",
      token: seal("refresh-tok", "u1"),
      status: "connected",
      connectedAt: new Date().toISOString(),
    });
  });

  it("evaluates eligibility honestly and drafts grounded copy without fake claims", async () => {
    const appId = await createApplication("u1", {
      resumeId: "r1",
      job: {
        title: "Business Analyst",
        company: "Example Corp",
        location: "Bengaluru",
        applyUrl: null,
        description: "Looking for an early-career Business Analyst proficient in Excel, SQL, and reporting.",
      },
    });
    const sixDaysAgo = new Date(Date.now() - 6 * 86_400_000).toISOString();
    await getStore().set("applications", appId, {
      ...(await getStore().get<any>("applications", appId)),
      status: "applied",
      appliedAt: sixDaysAgo,
      delivery: { status: "sent", to: "hr@example.in", test: false, at: sixDaysAgo, messageId: "m1" },
    });

    const record = await getStore().get<any>("applications", appId);
    const check = evaluateFollowUp(record);
    expect(check.eligible).toBe(true);
    expect(check.recommended).toBe(true);
    expect(check.daysSinceSent).toBeGreaterThanOrEqual(6);

    const draft = buildFollowUpDraft(record);
    expect(draft.subject).toContain("Business Analyst");
    expect(draft.body).toContain("Aarav Nair");
    expect(draft.body).toContain("Example Corp");

    // Replied/closed blocks follow-up
    expect(evaluateFollowUp({ ...record, status: "replied" }).eligible).toBe(false);
    // Test delivery blocks follow-up
    expect(evaluateFollowUp({ ...record, delivery: { ...record.delivery, test: true } }).eligible).toBe(false);
  });

  it("sends follow-up once via gmail.send and blocks duplicate live sends", async () => {
    const appId = await createApplication("u1", {
      resumeId: "r1",
      job: {
        title: "Data Analyst",
        company: "Swiggy",
        location: "Bengaluru",
        applyUrl: null,
        description: "Looking for SQL and Excel analysts.",
      },
    });
    const fiveDaysAgo = new Date(Date.now() - 5 * 86_400_000).toISOString();
    await getStore().set("applications", appId, {
      ...(await getStore().get<any>("applications", appId)),
      status: "applied",
      appliedAt: fiveDaysAgo,
      delivery: { status: "sent", to: "hr@swiggy.in", test: false, at: fiveDaysAgo, messageId: "m1" },
    });

    let sentCount = 0;
    const fakeFetch: typeof fetch = async url => {
      if (String(url).includes("/token")) {
        return new Response(JSON.stringify({ access_token: "acc-1" }));
      }
      sentCount++;
      return new Response(JSON.stringify({ id: "gmail-fu-1" }));
    };

    const res = await sendFollowUpEmail(
      "u1",
      appId,
      { subject: "Following up: Data Analyst", body: "Hello team, checking in." },
      new Date(),
      { fetch: fakeFetch }
    );
    expect(res.to).toBe("hr@swiggy.in");
    expect(res.test).toBe(false);
    expect(sentCount).toBe(1);

    await expect(
      sendFollowUpEmail(
        "u1",
        appId,
        { subject: "Second follow up", body: "Checking again" },
        new Date(),
        { fetch: fakeFetch }
      )
    ).rejects.toThrow(/already sent/i);
    expect(sentCount).toBe(1);
  });
});

describe("M3 — MV3 Co-Pilot extension integrity", () => {
  it("uses minimal MV3 permissions and no broad host scraping", () => {
    const manifestPath = path.resolve(process.cwd(), "extension", "manifest.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(["activeTab", "storage", "scripting"]);
    expect(manifest.host_permissions).toBeUndefined();
    // Always on only on HexaCV. Company pages are asked for once, by the person pressing Start.
    expect(manifest.content_scripts.flatMap((s: { matches: string[] }) => s.matches)).toEqual(["https://hexacv.online/*", "https://www.hexacv.online/*"]);
    expect(manifest.content_scripts.flatMap((s: { js: string[] }) => s.js)).toEqual(["bridge.js"]);
    expect(manifest.optional_host_permissions).toEqual(["https://*/*"]);
  });
});
