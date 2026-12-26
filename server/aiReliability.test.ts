/**
 * AI calls are counted against the person making them, end in time, and never
 * hand a provider's error text to the browser.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "node:net";

process.env.AI_PAUSED = "";
process.env.OPENROUTER_API_KEY = "test-key";

const reply = (content: unknown) =>
  new Response(
    JSON.stringify({
      id: "x",
      created: 0,
      model: "test/model",
      choices: [{ index: 0, message: { role: "assistant", content: JSON.stringify(content) }, finish_reason: "stop" }],
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );

let usage: typeof import("./usageTracker");
let llm: typeof import("./_core/llm");
let store: typeof import("./store");
let routers: typeof import("./routers");
let credits: typeof import("./credits");

beforeAll(async () => {
  usage = await import("./usageTracker");
  llm = await import("./_core/llm");
  store = await import("./store");
  routers = await import("./routers");
  credits = await import("./credits");
});

beforeEach(() => {
  store.resetStoreForTests();
  usage.resetCircuitsForTests();
  usage.resetQuotaCountersForTests();
  usage.resetUsageCountersForTests();
});

afterEach(() => vi.unstubAllGlobals());

const caller = (id: string | null) =>
  routers.appRouter.createCaller({
    user: id ? ({ id, role: "user" } as never) : null,
    req: { headers: {}, ip: "203.0.113.7" } as never,
    res: {} as never,
  });

const usageRows = () => store.getStore().list<{ userId: string | null; status: string }>("aiUsage");

describe("who an AI call is counted against", () => {
  it("charges the signed-in person's own daily quota, not a shared guest one", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply({ about: "Hello" })));
    const input = { summary: "s", jobTitle: "Developer", skills: "React", experienceHighlights: "x" };

    // The guest quota is 3 a day; a signed-in person gets their own, larger one.
    for (let i = 0; i < 5; i++) {
      await expect(caller("u1").ai.generateLinkedInAbout(input)).resolves.toBe("Hello");
    }
    expect((await usageRows()).map(r => r.userId)).toEqual(Array(5).fill("u1"));
  });

  it("records which application a call was for", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply({})));
    await usage.trackedInvokeLLM("t", { messages: [{ role: "user", content: "hi" }] }, { userId: "u4", applicationId: "app-1" });
    const rows = await store.getStore().list<{ applicationId: string | null }>("aiUsage");
    expect(rows.map(r => r.applicationId)).toEqual(["app-1"]);
  });

  it("counts a signed-in resume upload against that person", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply({})));
    await caller("u2").resume.parse({
      filename: "cv.txt",
      base64: Buffer.from("Asha Rao\nDeveloper\nSkills: React").toString("base64"),
    });
    expect((await usageRows()).map(r => r.userId)).toEqual(["u2"]);
  });
});

describe("a provider that misbehaves", () => {
  it("gives up on a hung request and cancels it", async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) => {
        signal = init.signal ?? undefined;
        return new Promise<Response>((_, reject) =>
          signal?.addEventListener("abort", () => reject(new Error("aborted")))
        );
      })
    );
    await expect(
      usage.trackedInvokeLLM("t", { messages: [{ role: "user", content: "hi" }] }, { userId: "u3", timeoutMs: 50 })
    ).rejects.toThrow(/timed out/);
    expect(signal?.aborted).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not retry a request the provider rejected", async () => {
    const fetchMock = vi.fn(async () => new Response("bad request", { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(llm.invokeLLM({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(/400/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives the credit back when the answer is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), { status: 200 })
      )
    );
    const before = (await credits.getUsage("u4")).remaining;
    await caller("u4")
      .ai.analyzeJobDescription({ jobDescription: "React developer wanted. ".repeat(20) })
      .catch(() => undefined);
    const after = (await credits.getUsage("u4")).remaining;
    const rows = await usageRows();
    expect(rows.length).toBeGreaterThan(0);
    // Either the credit came back, or a usable analysis was delivered without the model.
    const builds = await store.getStore().list<{ stage: string }>("builds");
    expect(after).toBe(builds[0].stage === "done" ? before - 1 : before);
  });

  it("reads the resume itself when the answer is empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply({})));
    const parsed = await caller("u6").resume.parse({
      filename: "cv.txt",
      base64: Buffer.from(
        "Asha Rao\nasha@example.test\n\nSummary\nDeveloper who builds pages with React.\n\nSkills\nReact, SQL"
      ).toString("base64"),
    });
    expect(parsed.header.email).toBe("asha@example.test");
    expect(parsed.skills?.length).toBeGreaterThan(0);
  });

  it("keeps the provider's error text away from the browser", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("secret-upstream-detail", { status: 400 }))
    );
    const { createApp } = await import("./_core/app");
    const auth = await import("./_core/auth");
    const spy = vi.spyOn(auth, "authenticateRequest").mockResolvedValue({ id: "u5", role: "user" } as never);
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise(done => server.once("listening", done));
    const { port } = server.address() as AddressInfo;
    const realFetch = (await vi.importActual<{ default?: unknown }>("node:http")) as typeof import("node:http");
    const body = JSON.stringify({
      json: { summary: "s", jobTitle: "Developer", skills: "React", experienceHighlights: "x" },
    });
    const text = await new Promise<string>((resolve, reject) => {
      const request = realFetch.request(
        { host: "127.0.0.1", port, method: "POST", path: "/api/trpc/ai.generateLinkedInAbout", headers: { "content-type": "application/json" } },
        response => {
          let data = "";
          response.on("data", chunk => (data += chunk));
          response.on("end", () => resolve(data));
        }
      );
      request.on("error", reject);
      request.end(body);
    });
    server.close();
    spy.mockRestore();
    expect(text).toContain("error");
    expect(text).not.toContain("secret-upstream-detail");
    expect(text).not.toContain("LLM invoke failed");
  });
});
