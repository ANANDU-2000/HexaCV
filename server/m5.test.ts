/** Milestone 5: faults found in the AI, email, payment and settings paths. Google, Razorpay and the model are stand-ins. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";
import { createApplication } from "./applications/store";
import { sendFollowUpEmail } from "./automation/followUp";
import { runAutomation } from "./automation/worker";
import { getPass } from "./billing/plans";
import { clearRuntimeConfigCache, getConfigValue, setConfigValue } from "./config/runtimeConfig";
import * as db from "./db";
import { getUsage } from "./credits";
import { seal } from "./gmail/crypto";
import { analyzePost } from "./hiring/analyze";
import { runIngestion } from "./jobs/ingest";
import { fulfillVerifiedPayment, revokeRefundedOrder } from "./payments/razorpay";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";
import { resetCircuitsForTests, resetUsageCountersForTests, trackedInvokeLLM } from "./usageTracker";

const DAY = 86_400_000;

beforeEach(() => {
  resetStoreForTests();
  resetCircuitsForTests();
  resetUsageCountersForTests();
  clearRuntimeConfigCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  process.env.GOOGLE_CLIENT_ID = "test-cid";
  process.env.GOOGLE_CLIENT_SECRET = "test-secret";
  process.env.GOOGLE_REDIRECT_URI = "https://hexacv.online/api/gmail/callback";
  ENV.openrouterApiKey = "test-key";
});

/** A model that answers with whatever `reply` makes of the request. */
function model(reply: (sent: string) => string, delayMs = 0) {
  const sent: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: { body: string }) => {
      sent.push(init.body);
      if (delayMs) await new Promise(done => setTimeout(done, delayMs));
      return new Response(
        JSON.stringify({ id: "g", created: 1, model: "m", choices: [{ index: 0, message: { role: "assistant", content: reply(init.body) }, finish_reason: "stop" }] })
      );
    })
  );
  return sent;
}

describe("contact details stay with us", () => {
  it("sends the model stand-ins for emails and phone numbers, and puts the real ones back", async () => {
    const sent = model(body => {
      const user = JSON.parse(body).messages.at(-1).content as string;
      return JSON.stringify({ seen: user });
    });
    const text = "Asha Rao, asha@example.test, +91 98765 43210, built a shop in 2024. Also 9123456780.";
    const result = await trackedInvokeLLM("extract", { messages: [{ role: "user", content: text }] }, { userId: "u1" });

    expect(sent[0]).not.toContain("asha@example.test");
    expect(sent[0]).not.toContain("98765");
    expect(sent[0]).not.toContain("9123456780");
    expect(sent[0]).toContain("2024");
    expect(JSON.parse(result.choices[0].message.content as string).seen).toBe(text);
  });
});

describe("guest AI allowance", () => {
  it("cannot be passed by calls made at the same moment", async () => {
    const sent = model(() => "ok", 20);
    const call = () => trackedInvokeLLM("extract", { messages: [{ role: "user", content: "hi" }] }, { guestKey: "ip:1.2.3.4" });
    const results = await Promise.allSettled([call(), call(), call(), call(), call()]);

    expect(sent).toHaveLength(3);
    expect(results.filter(r => r.status === "rejected")).toHaveLength(2);
  });

  it("is not used up by a call that failed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 400 })));
    const call = () => trackedInvokeLLM("extract", { messages: [{ role: "user", content: "hi" }] }, { guestKey: "ip:5.6.7.8" });
    for (let i = 0; i < 3; i++) {
      await expect(call()).rejects.toThrow(/400/);
      resetCircuitsForTests();
    }
    const sent = model(() => "ok");
    await call();
    expect(sent).toHaveLength(1);
  });
});

describe("unused AI endpoints", () => {
  it("are gone, so nobody can run the model without being charged", () => {
    const names = Object.keys(appRouter._def.procedures);
    for (const name of [
      "generateSuggestions",
      "improveBullets",
      "improveSummary",
      "improveProjectBullets",
      "generateLinkedInAbout",
      "atsAudit",
      "generateInterviewQuestions",
      "generateRecruiterOutreach",
    ]) {
      expect(names).not.toContain(`ai.${name}`);
    }
  });
});

describe("a repeated request", () => {
  it("is turned away while the first is still running, and charges once", async () => {
    const user = (await db.syncUser({ id: "twice", email: "twice@example.test", name: "T", loginMethod: "password", adminClaim: false }))!;
    const caller = appRouter.createCaller({ user, req: { headers: {} }, res: {} } as unknown as TrpcContext);
    const input = { resumeContent: JSON.stringify({ header: { name: "T" }, skills: [{ category: "Web", skills: ["React"] }] }) };
    model(() => "{}", 20);

    const results = await Promise.allSettled([caller.ai.analyzeResume(input), caller.ai.analyzeResume(input)]);

    expect(results.map(r => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((results.find(r => r.status === "rejected") as PromiseRejectedResult).reason.code).toBe("CONFLICT");
    expect((await getUsage(user.id)).used).toBe(1);
    // Once it has finished, the person may run it again.
    await caller.ai.analyzeResume(input);
    expect((await getUsage(user.id)).used).toBe(2);
  });
});

describe("refunding an order from a pass that has ended", () => {
  const order = (id: string) => ({
    id: `row_${id}`,
    userId: "u1",
    tier: "pro",
    amountPaise: 49900,
    currency: "INR",
    days: 30,
    credits: 40,
    sends: 100,
    sendsPerDay: 10,
    razorpayOrderId: id,
    razorpayPaymentId: null,
    status: "pending" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const buy = async (id: string) => {
    await getStore().set("paymentOrders", id, order(id));
    await fulfillVerifiedPayment({ razorpayOrderId: id, razorpayPaymentId: `pay_${id}` });
  };

  it("leaves the pass bought afterwards alone, apart from unused sends carried into it", async () => {
    await buy("order_old");
    const old = (await getPass("u1"))!;
    await getStore().set("subscriptions", "u1", { ...old, startDate: new Date(Date.now() - 40 * DAY), endDate: new Date(Date.now() - 10 * DAY), sent: 40 });
    await new Promise(done => setTimeout(done, 5));
    await buy("order_new");
    const before = (await getPass("u1"))!;
    expect(before.sends).toBe(160);

    await revokeRefundedOrder("order_old");
    const after = (await getPass("u1"))!;

    expect(after.endDate.getTime()).toBe(before.endDate.getTime());
    expect(after.credits).toBe(40);
    expect(after.sends).toBe(100);
  });

  it("still takes back an order that is part of the running pass", async () => {
    await buy("order_a");
    await new Promise(done => setTimeout(done, 5));
    await buy("order_b");
    await revokeRefundedOrder("order_a");
    const pass = (await getPass("u1"))!;
    expect(pass.credits).toBe(40);
    expect(pass.sends).toBe(100);
  });
});

describe("follow-up emails", () => {
  let appId: string;
  let sends: number;
  let answer: () => Response;

  const gmail = {
    fetch: (async (url: string) => {
      if (String(url).includes("/token")) return new Response(JSON.stringify({ access_token: "a" }));
      sends++;
      return answer();
    }) as unknown as typeof fetch,
  };
  const send = () => sendFollowUpEmail("u1", appId, { subject: "Following up", body: "Checking in." }, new Date(), gmail);
  const settings = (patch: object = {}) =>
    getStore().set("config", "automation", { enabled: true, requirePaid: false, forceSafeMode: false, ...patch });

  beforeEach(async () => {
    sends = 0;
    answer = () => new Response(JSON.stringify({ id: "msg-1" }));
    await settings();
    await getStore().set("gmailConnections", "u1", { userId: "u1", email: "me@gmail.com", token: seal("r", "u1"), status: "connected", connectedAt: "" });
    await getStore().set("resumes", "r1", { id: "r1", userId: "u1", title: "CV", content: JSON.stringify([{ id: "s1", type: "header", title: "Header", order: 0, content: { header: { name: "Me", email: "me@example.test", links: [] } } }]), updatedAt: new Date().toISOString() });
    appId = await createApplication("u1", {
      resumeId: "r1",
      job: { title: "Analyst", company: "Acme", location: "", applyUrl: null, description: "SQL" },
    });
    const at = new Date(Date.now() - 6 * DAY).toISOString();
    await getStore().set("applications", appId, {
      ...(await getStore().get<object>("applications", appId)),
      status: "applied",
      delivery: { status: "sent", to: "hr@acme.example", test: false, at, messageId: "m0" },
    });
  });

  it("needs the same pass as sending the application", async () => {
    await settings({ requirePaid: true });
    await expect(send()).rejects.toThrow(/need a pass/);
    expect(sends).toBe(0);
  });

  it("stops when sending is switched off", async () => {
    await settings({ enabled: false });
    await expect(send()).rejects.toThrow(/switched off/);
    expect(sends).toBe(0);
  });

  it("is never sent again when Gmail's answer was unclear", async () => {
    answer = () => new Response("{}", { status: 500 });
    await expect(send()).rejects.toThrow();
    answer = () => new Response(JSON.stringify({ id: "msg-2" }));
    await expect(send()).rejects.toThrow(/Sent folder/);
    expect(sends).toBe(1);
  });

  it("is never sent again when recording it failed", async () => {
    const store = getStore();
    answer = () => {
      vi.spyOn(store, "transaction").mockRejectedValueOnce(new Error("database down"));
      return new Response(JSON.stringify({ id: "msg-1" }));
    };
    await expect(send()).resolves.toMatchObject({ messageId: "msg-1" });
    await expect(send()).rejects.toThrow(/Sent folder|already sent/);
    expect(sends).toBe(1);
  });

  it("can be tried again after Gmail refused it", async () => {
    answer = () => new Response(JSON.stringify({ error: { message: "bad" } }), { status: 400 });
    await expect(send()).rejects.toThrow(/refused/);
    answer = () => new Response(JSON.stringify({ id: "msg-2" }));
    await expect(send()).resolves.toMatchObject({ messageId: "msg-2" });
  });
});

describe("keys saved in Admin", () => {
  it("are used when reading a hiring post", async () => {
    delete process.env.OPENROUTER_API_KEY;
    ENV.openrouterApiKey = "";
    await setConfigValue("OPENROUTER_API_KEY", "sk-or-from-admin", "admin");
    const sent = model(() => JSON.stringify({ title: "Data Analyst", company: "", deadline: "", salary: "" }));
    await analyzePost("Hiring: Data Analyst. Send your CV to hr@acme.example", "", { userId: "u1" });
    expect(sent).toHaveLength(1);
  });

  it.each([
    ["the Auto Apply run", () => runAutomation()],
    ["the job refresh", () => runIngestion()],
  ])("are loaded by %s", async (_name, run) => {
    await getStore().set("config", "runtime", { entries: { OPENROUTER_MODEL: { value: "vault/model", updatedAt: "", updatedBy: "" } } });
    clearRuntimeConfigCache();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    await run();
    expect(getConfigValue("OPENROUTER_MODEL")).toBe("vault/model");
  });

  it("cannot point the model key at a plain-http address", async () => {
    await expect(setConfigValue("OPENROUTER_API_URL", "http://models.example/v1", "admin")).rejects.toThrow(/https/);
    await expect(setConfigValue("OPENROUTER_API_URL", "http://127.0.0.1:4555/v1", "admin")).resolves.toBeTruthy();
  });
});
