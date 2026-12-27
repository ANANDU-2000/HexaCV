/**
 * Email Auto Apply and the money flow, end to end, with the real code at every step.
 * Only the outside services are stood in for: OpenRouter, Razorpay's API and Gmail.
 * Set E2E_OUT=<folder> to keep the sent email and its CV PDF for a person to look at.
 */
import { createHmac } from "crypto";
import { mkdirSync, writeFileSync } from "fs";
import type { AddressInfo } from "net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.OPENROUTER_API_KEY = "test-key";
});

import type { TrpcContext } from "./_core/context";
import { createApp } from "./_core/app";
import { getApplication, listApplications } from "./applications/store";
import { getRule, patchRule } from "./automation/access";
import { listItems } from "./automation/queue";
import { getSettings } from "./automation/settings";
import { runAutomation } from "./automation/worker";
import { getPass } from "./billing/plans";
import * as db from "./db";
import { SEND_SCOPE, type GmailDeps } from "./gmail/client";
import { finishConnect, receiveCallback, startConnect } from "./gmail/connection";
import { writeIndex, type IndexEntry } from "./jobs/jobIndex";
import { saveProfile } from "./jobs/profile";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";
import { EMPTY_PROFILE } from "@shared/jobs";
import { userSpendUsd } from "./usageTracker";

const USER = "meera";
const ME = "meera.test@gmail.com";
const WEBHOOK_SECRET = "whsec_test";
/** Monday 10:00 in India. */
const MORNING = new Date("2027-01-04T04:30:00.000Z");
const later = (minutes: number) => new Date(MORNING.getTime() + minutes * 60_000);

const realFetch = globalThis.fetch;
const aiCalls: string[] = [];
const razorpayOrders: unknown[] = [];

/** Answers like OpenRouter would, using only facts from the CV it is given. */
function modelAnswer(body: { messages: Array<{ content: string }>; response_format?: { json_schema?: { name: string } } }) {
  const name = body.response_format?.json_schema?.name ?? "email_body";
  aiCalls.push(name);
  const user = String(body.messages.at(-1)?.content ?? "");
  let content: string;
  if (name === "application_draft") {
    const resume = JSON.parse(user.slice(user.indexOf("RESUME\n") + 7, user.indexOf("\n\nLISTING")));
    content = JSON.stringify({
      summary: resume.summary,
      experiences: resume.experiences.map((e: { id: string; bullets: string[] }) => ({ id: e.id, bullets: e.bullets })),
      projects: resume.projects.map((p: { id: string; description: string }) => ({ id: p.id, description: p.description })),
      answers: [],
    });
  } else if (name === "cover_letter_generator") {
    content = JSON.stringify({
      greeting: "Dear Hiring Manager,",
      subject: "Application for React Developer",
      opening: "I am applying for the React Developer role.",
      bodyParagraphs: ["At Zenith Labs I built React components for a customer dashboard as an intern."],
      closing: "I would be glad to talk.",
      signoff: "Regards, Meera Das",
      evidenceUsed: ["Built React components for a customer dashboard"],
      warnings: [],
    });
  } else if (name === "cv_review") {
    content = JSON.stringify({ findings: [], questions: [] });
  } else {
    content =
      "I'm applying for the React Developer role. As a frontend intern at Zenith Labs I built React components for a customer dashboard. " +
      "I also built TaskBoard, a task tracker in React and Node.js.";
  }
  return new Response(
    JSON.stringify({
      choices: [{ message: { role: "assistant", content } }],
      model: "deepseek/deepseek-v4.1-flash",
      usage: { prompt_tokens: 1500, completion_tokens: 300, total_tokens: 1800, cost: 0.0006 },
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}

const outside = (async (input: unknown, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith("https://openrouter.ai/")) return modelAnswer(JSON.parse(String(init?.body)));
  if (url === "https://api.razorpay.com/v1/orders") {
    const order = { id: `order_test_${razorpayOrders.length + 1}`, ...JSON.parse(String(init?.body)) };
    razorpayOrders.push(order);
    return new Response(JSON.stringify(order), { status: 200 });
  }
  return realFetch(input as RequestInfo, init);
}) as typeof fetch;

/** What Gmail was asked to send, decoded. */
const sent: string[] = [];
let gmailAnswer = () => new Response(JSON.stringify({ id: `gmail-${sent.length}` }), { status: 200 });
const idToken = `x.${Buffer.from(JSON.stringify({ email: ME })).toString("base64url")}.y`;
const gmail: GmailDeps = {
  fetch: (async (url: unknown, init?: RequestInit) => {
    if (String(url).includes("/token")) {
      return new Response(JSON.stringify({ refresh_token: "r", access_token: "a", id_token: idToken, scope: SEND_SCOPE }));
    }
    sent.push(Buffer.from(JSON.parse(String(init?.body)).raw, "base64url").toString());
    return gmailAnswer();
  }) as typeof fetch,
};

const caller = () =>
  appRouter.createCaller({ user: { id: USER, role: "user", name: "Meera", email: ME }, req: {}, res: {} } as unknown as TrpcContext);

let server: ReturnType<ReturnType<typeof createApp>["listen"]>;
const webhook = async (event: object) => {
  const body = JSON.stringify(event);
  const port = (server.address() as AddressInfo).port;
  return realFetch(`http://127.0.0.1:${port}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-razorpay-signature": createHmac("sha256", WEBHOOK_SECRET).update(body).digest("hex") },
    body,
  });
};

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: MORNING });
  vi.stubGlobal("fetch", outside);
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost:3100/api/gmail/callback");
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_key");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "rzp_test_secret");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", WEBHOOK_SECRET);
  server = createApp().listen(0);
  resetStoreForTests();
});
afterAll(() => {
  server?.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** One email part, decoded. */
function part(mime: string, type: string) {
  const at = mime.indexOf(`Content-Type: ${type}`);
  if (at < 0) return null;
  const rest = mime.slice(at);
  const start = rest.indexOf("\r\n\r\n") >= 0 ? rest.indexOf("\r\n\r\n") + 4 : rest.indexOf("\n\n") + 2;
  const end = rest.indexOf("\n--", start);
  const encoded = rest.slice(start, end < 0 ? undefined : end).replace(/\s+/g, "");
  return Buffer.from(encoded, "base64");
}

describe("email Auto Apply with a paid pass, end to end", () => {
  it("signs up, writes a CV and connects Gmail", async () => {
    await db.syncUser({ id: USER, email: ME, name: "Meera Das", loginMethod: "password" } as Parameters<typeof db.syncUser>[0]);
    await db.createResume({
      id: "cv1",
      userId: USER,
      title: "Meera Das CV",
      templateId: "classic-ats-blue",
      content: JSON.stringify({
        sections: [
          { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Meera Das", email: ME, phone: "+91 98470 00000", location: "Kochi", links: [{ label: "GitHub", url: "https://github.com/meeradas" }] } } },
          { id: "sum", type: "summary", order: 2, visible: true, content: { summary: "Computer science graduate who builds web apps in React and Node.js." } },
          { id: "s", type: "skills", order: 3, visible: true, content: { skills: [{ category: "Web", skills: ["React", "JavaScript", "Node.js", "HTML", "CSS"] }] } },
          { id: "x", type: "experience", order: 4, visible: true, content: { experiences: [{ id: "e1", role: "Frontend Intern", company: "Zenith Labs", startDate: "2026-01", endDate: "2026-06", description: ["Built React components for a customer dashboard", "Fixed layout bugs reported by the QA team"] }] } },
          { id: "p", type: "projects", order: 5, visible: true, content: { projects: [{ id: "p1", name: "TaskBoard", technologies: ["React", "Node.js"], description: "A task tracker in React and Node.js with login and drag-and-drop lists." }] } },
          { id: "ed", type: "education", order: 6, visible: true, content: { educations: [{ id: "d1", degree: "B.Tech", field: "Computer Science", institution: "CUSAT", graduationDate: "2026" }] } },
        ],
      }),
      jobDescriptionId: null,
    });
    const { updatedAt: _, ...profile } = EMPTY_PROFILE;
    await saveProfile(USER, { ...profile, skills: ["React", "JavaScript", "Node.js"], yearsExperience: 0, cities: ["Kochi"], targetRoles: ["React Developer"] });
    const state = new URL(await startConnect(USER)).searchParams.get("state")!;
    await finishConnect(USER, await receiveCallback(state, "code", gmail));
    await patchRule(USER, { resumeId: "cv1", safeMode: false, status: "active", consentAt: MORNING.toISOString() });

    const posted = "2027-01-03T00:00:00.000Z";
    const job: IndexEntry = {
      id: "f".repeat(32), title: "React Developer", company: "Kochi Softworks", location: "Kochi", cities: ["Kochi"],
      workMode: "onsite", level: "entry", minYears: 0, isTech: true, skills: ["React", "JavaScript"], employmentType: null,
      salary: null, postedAt: posted, source: "technopark", publisher: "Technopark", applyUrl: "https://example.com/job",
      applyEmail: "careers@kochisoftworks.in", emailBasis: "asked", firstSeenAt: posted, lastSeenAt: posted,
      sourceId: "s", dedupeKey: "f", contentHash: "f", hidden: false,
    };
    await writeIndex([job]);
    await getStore().set("jobs", job.id, {
      ...job,
      status: "open",
      description:
        "Kochi Softworks is hiring a React Developer for our Kochi office. Freshers welcome. You will build React screens " +
        "for client dashboards with JavaScript, HTML and CSS. Send your resume to careers@kochisoftworks.in",
    });
  });

  it("prepares nothing without a pass, and says why", async () => {
    expect((await getSettings()).requirePaid).toBe(true);
    await runAutomation({ now: MORNING, gmail });
    expect(await listItems(USER)).toHaveLength(0);
    expect((await getRule(USER)).note).toMatch(/pass/i);
  });

  it("sells a Starter pass through Razorpay test checkout and grants it from the webhook", async () => {
    const order = await caller().billing.createCheckoutSession({ tier: "starter" });
    expect(order).toMatchObject({ amount: 14900, currency: "INR", keyId: "rzp_test_key" });
    expect(razorpayOrders[0]).toMatchObject({ amount: 14900, currency: "INR", notes: { userId: USER, tier: "starter" } });

    const paid = { event: "payment.captured", payload: { payment: { entity: { id: "pay_test_1", order_id: order.orderId, amount: 14900, currency: "INR" } } } };
    expect((await webhook(paid)).status).toBe(200);
    // Razorpay sends the same event again: nothing more is granted.
    expect(await (await webhook(paid)).json()).toMatchObject({ duplicate: true });
    // A forged event is refused.
    const forged = await realFetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/webhooks/razorpay`, {
      method: "POST", headers: { "content-type": "application/json", "x-razorpay-signature": "bad" }, body: JSON.stringify(paid),
    });
    expect(forged.status).toBe(400);

    const pass = await getPass(USER);
    expect(pass).toMatchObject({ tier: "starter", sends: 25, sent: 0, sendsPerDay: 5 });
    const status = await caller().billing.status();
    expect(status).toMatchObject({ tier: "starter", sends: { total: 25, sent: 0, perDay: 5 } });
  });

  it("finds the job, tailors the CV, writes the email and schedules it", async () => {
    await runAutomation({ now: MORNING, gmail });
    const [item] = await listItems(USER);
    expect(item).toMatchObject({ status: "scheduled", to: "careers@kochisoftworks.in", test: false, company: "Kochi Softworks" });
    expect(item.why.join(" ")).toMatch(/React Developer/);
    expect(aiCalls).toEqual(expect.arrayContaining(["application_draft", "email_body"]));
    const app = await getApplication(USER, item.applicationId!);
    expect(app.email?.subject).toContain("React Developer");
    expect(app.email?.body).toContain("Zenith Labs");
    expect(app.delivery).toMatchObject({ status: "scheduled" });
    // Nothing is used up until Gmail accepts the email.
    expect((await getPass(USER))?.sent).toBe(0);
  });

  it("sends after the review delay with the CV attached, and uses one send", async () => {
    await runAutomation({ now: later(31), gmail });
    expect(sent).toHaveLength(1);
    const mime = sent[0];
    expect(mime).toContain("To: careers@kochisoftworks.in");
    expect(mime).toMatch(/Subject: .*React Developer/);
    const pdf = part(mime, "application/pdf");
    expect(pdf?.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf!.length).toBeGreaterThan(2000);

    const [item] = await listItems(USER);
    expect(item).toMatchObject({ status: "sent", messageId: "gmail-1" });
    const app = await getApplication(USER, item.applicationId!);
    expect(app).toMatchObject({ status: "applied", delivery: { status: "sent", messageId: "gmail-1" } });
    expect((await getPass(USER))?.sent).toBe(1);

    if (process.env.E2E_OUT) {
      mkdirSync(process.env.E2E_OUT, { recursive: true });
      writeFileSync(`${process.env.E2E_OUT}/sent-email.eml`, mime);
      writeFileSync(`${process.env.E2E_OUT}/attached-cv.pdf`, pdf!);
    }
  });

  it("never sends or charges twice, and records the AI cost", async () => {
    await runAutomation({ now: later(90), gmail });
    await runAutomation({ now: later(24 * 60), gmail });
    expect(sent).toHaveLength(1);
    expect((await getPass(USER))?.sent).toBe(1);
    expect((await listApplications(USER)).filter(a => a.status === "applied")).toHaveLength(1);
    const usage = await getStore().list<{ userId?: string; costUsd: string; status: string }>("aiUsage");
    const mine = usage.filter(u => u.userId === USER && u.status === "success");
    expect(mine.length).toBeGreaterThan(0);
    // The cost OpenRouter reports is what is recorded, not an estimate.
    expect(mine.reduce((sum, u) => sum + Number(u.costUsd), 0)).toBeCloseTo(0.0006 * mine.length, 6);
    expect(await userSpendUsd(USER)).toBeCloseTo(0.0006 * mine.length, 6);
  });

  it("takes the sends back when the payment is refunded", async () => {
    const [order] = razorpayOrders as Array<{ id: string }>;
    const refund = { event: "refund.processed", payload: { payment: { entity: { id: "pay_test_1", order_id: order.id, amount: 14900, amount_refunded: 14900, currency: "INR" } } } };
    expect((await webhook(refund)).status).toBe(200);
    const pass = await getPass(USER);
    // The one email already sent stays counted; nothing more can go.
    expect(pass?.sends ?? 0).toBeLessThanOrEqual(1);
  });
});
