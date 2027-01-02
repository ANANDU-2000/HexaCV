/**
 * The ten product journeys over HTTP, against the Firebase Auth and Firestore
 * emulators. Only OpenRouter, Razorpay's order API and Gmail are stood in for,
 * so a pass here says nothing about those three services themselves.
 * Run with `npm run test:integration`.
 */
import { createHmac } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createTRPCClient, httpLink } from "@trpc/client";
import superjson from "superjson";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  Object.assign(process.env, {
    AI_PAUSED: "false",
    OPENROUTER_API_KEY: "test-key",
    GOOGLE_CLIENT_ID: "id",
    GOOGLE_CLIENT_SECRET: "secret",
    GOOGLE_REDIRECT_URI: "http://localhost:3100/api/gmail/callback",
    TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
    RAZORPAY_KEY_ID: "rzp_test_key",
    RAZORPAY_KEY_SECRET: "rzp_test_secret",
    RAZORPAY_WEBHOOK_SECRET: "whsec_test",
  });
});

import { createApp } from "../_core/app";
import { setAdminClaim } from "../_core/auth";
import { getSettings, saveSettings } from "../automation/settings";
import { runAutomation } from "../automation/worker";
import { writeIndex, type IndexEntry } from "../jobs/jobIndex";
import type { AppRouter } from "../routers";
import { getStore } from "../store";
import { modelAnswer } from "../testing/modelStandIn";

const PROJECT = "demo-hexacv";
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FIRESTORE = process.env.FIRESTORE_EMULATOR_HOST;
const PASSWORD = "emulator-only-password";
const ME = "journey.gmail@example.test";

/** Every message Gmail was asked to send, decoded. */
const mail: string[] = [];
const realFetch = globalThis.fetch;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

const outside = (async (input: unknown, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith("https://openrouter.ai/")) return modelAnswer(JSON.parse(String(init?.body)));
  if (url === "https://api.razorpay.com/v1/orders") return json({ id: "order_journey", ...JSON.parse(String(init?.body)) });
  if (url.startsWith("https://oauth2.googleapis.com/")) {
    const idToken = `x.${Buffer.from(JSON.stringify({ email: ME })).toString("base64url")}.y`;
    return json({ refresh_token: "r", access_token: "a", id_token: idToken, scope: "https://www.googleapis.com/auth/gmail.send" });
  }
  if (url.startsWith("https://gmail.googleapis.com/")) {
    mail.push(Buffer.from(JSON.parse(String(init?.body)).raw, "base64url").toString());
    return json({ id: `gmail-${mail.length}` });
  }
  return realFetch(input as RequestInfo, init);
}) as typeof fetch;

/** Each journey gets its own app, so one doesn't use up another's rate limit. */
const servers: Server[] = [];
async function app() {
  const server = createApp().listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise(done => server.once("listening", done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const client = (base: string, token?: string, headers: Record<string, string> = {}) =>
  createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: `${base}/api/trpc`,
        transformer: superjson,
        headers: { ...headers, ...(token && { authorization: `Bearer ${token}` }) },
      }),
    ],
  });

async function identity(method: string, body: object) {
  const res = await realFetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/${method}?key=demo-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true, ...body }),
  });
  const data = (await res.json()) as { localId: string; idToken: string };
  if (!res.ok) throw new Error(`${method}: ${JSON.stringify(data)}`);
  return { uid: data.localId, token: data.idToken };
}
const signUp = (email: string) => identity("accounts:signUp", { email, password: PASSWORD });
const signIn = (email: string) => identity("accounts:signInWithPassword", { email, password: PASSWORD });

/** What opening the link in the confirmation email does, done through the emulator. */
async function confirmEmail(uid: string) {
  const res = await realFetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer owner" },
    body: JSON.stringify({ localId: uid, emailVerified: true }),
  });
  if (!res.ok) throw new Error(`confirmEmail: ${await res.text()}`);
}

/** A new account with a confirmed email, on a fresh app. */
async function person(email: string) {
  const base = await app();
  await confirmEmail((await signUp(email)).uid);
  const account = await signIn(email);
  return { base, ...account, api: client(base, account.token) };
}

const code = (value: string) => ({ data: { code: value } });

const cv = (skills: string[]) => ({
  title: "My CV",
  templateId: "classic-ats-blue" as const,
  content: JSON.stringify({
    sections: [
      { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Meera Das", email: ME, phone: "", location: "Kochi", links: [] } } },
      { id: "sum", type: "summary", order: 2, visible: true, content: { summary: "Graduate who builds web apps in React." } },
      { id: "s", type: "skills", order: 3, visible: true, content: { skills: [{ category: "Web", skills }] } },
      { id: "x", type: "experience", order: 4, visible: true, content: { experiences: [{ id: "e1", role: "Frontend Intern", company: "Zenith Labs", startDate: "2026-01", endDate: "2026-06", description: ["Built React components for a customer dashboard"] }] } },
    ],
  }),
});

const careerProfile = {
  headline: "React developer",
  skills: ["React", "JavaScript"],
  yearsExperience: 0,
  cities: ["Kochi" as const],
  workModes: [],
  targetRoles: ["React Developer"],
  education: "" as const,
  employmentTypes: [],
  states: [],
  relocate: false,
  minSalaryLpa: null,
  excludedCompanies: [],
};

const JOB = "c".repeat(32);
async function seedJob() {
  const seen = new Date().toISOString();
  const job = {
    id: JOB, title: "React Developer", company: "Kochi Softworks", location: "Kochi", cities: ["Kochi"],
    workMode: "onsite" as const, level: "entry" as const, minYears: 0, isTech: true, skills: ["React", "Docker"],
    employmentType: null, salary: null, postedAt: seen, source: "greenhouse" as const, publisher: null,
    applyUrl: "https://example.com/apply", firstSeenAt: seen, lastSeenAt: seen,
  };
  await getStore().set("jobs", JOB, {
    ...job,
    status: "open",
    description: "We are hiring a React Developer in Kochi. Freshers welcome. You will build React screens and ship them with Docker.",
  });
  await writeIndex([{ ...job, sourceId: "s", dedupeKey: "k", contentHash: "h", hidden: false } as IndexEntry]);
}

beforeAll(async () => {
  if (!AUTH || !FIRESTORE) throw new Error("Run through `npm run test:integration`: the emulators are not set");
  await realFetch(`http://${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await realFetch(`http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
  vi.stubGlobal("fetch", outside);
  await seedJob();
});

afterAll(() => {
  servers.forEach(server => server.close());
  vi.unstubAllGlobals();
});

describe("product journeys", () => {
  it("T1: visitor, register, career profile, CV, Home", async () => {
    const base = await app();
    const visitor = client(base);
    const plans = await visitor.billing.plans.query();
    expect(plans.pro.pricePaise).toBeGreaterThan(0);
    await expect(visitor.resume.list.query()).rejects.toMatchObject(code("UNAUTHORIZED"));

    const me = await person("t1@example.test");
    expect(await me.api.auth.me.query()).toMatchObject({ id: me.uid, role: "user" });
    expect((await me.api.profile.get.query()).updatedAt).toBeNull();

    await me.api.profile.save.mutate(careerProfile);
    await me.api.resume.create.mutate(cv(["React", "JavaScript"]));

    // What Home reads.
    expect(await me.api.resume.list.query()).toHaveLength(1);
    expect((await me.api.profile.get.query()).targetRoles).toEqual(["React Developer"]);
    expect(await me.api.applications.list.query()).toEqual([]);
  });

  it("T2: sign in, find jobs, filter, save, see saved", async () => {
    await person("t2@example.test");
    const me = client(await app(), (await signIn("t2@example.test")).token);

    const found = await me.jobs.search.query({ q: "react", city: "Kochi", earlyCareer: true, techOnly: true });
    expect(found.items.map(i => i.job.id)).toEqual([JOB]);
    expect((await me.jobs.search.query({ q: "react", city: "Mumbai" })).items).toEqual([]);

    await me.jobs.save.mutate({ id: JOB });
    await me.jobs.save.mutate({ id: JOB });
    expect(await me.jobs.saved.query()).toMatchObject([{ jobId: JOB, open: true, applyUrl: "https://example.com/apply" }]);
  });

  it("T3: CV, job, tailored CV and letter, tracker", async () => {
    const me = await person("t3@example.test");
    const resume = await me.api.resume.create.mutate(cv(["React", "JavaScript"]));

    const { id } = await me.api.applications.create.mutate({ jobId: JOB });
    expect((await me.api.applications.create.mutate({ jobId: JOB })).id).toBe(id);

    const drafted = await me.api.applications.draft.mutate({ id, questions: [] });
    expect(drafted.application.coverLetter).toContain("Zenith Labs");
    expect(drafted.skills.missing).toEqual(["Docker"]);

    await me.api.applications.save.mutate({ id, status: "applied", notes: "Sent on their site", followUpDate: "2027-02-01" });
    expect(await me.api.applications.list.query()).toMatchObject([{ id, status: "applied", followUpDate: "2027-02-01" }]);
    // The original CV is untouched by tailoring.
    expect((await me.api.resume.get.query({ id: resume.id })).content).toBe(resume.content);

    const other = await person("t3-other@example.test");
    await expect(other.api.applications.get.query({ id })).rejects.toMatchObject(code("NOT_FOUND"));
  });

  it("T4: profile, recommended jobs, skill gaps, roadmap", async () => {
    const me = await person("t4@example.test");
    await me.api.profile.save.mutate(careerProfile);

    const { items } = await me.api.career.recommendations.query();
    expect(items[0].job.id).toBe(JOB);
    const { gaps } = await me.api.career.gaps.query({ jobId: JOB });
    expect(gaps.filter(g => !g.have).map(g => g.skill)).toEqual(["Docker"]);

    const roadmap = await me.api.career.createRoadmap.mutate({ jobId: JOB });
    const first = roadmap.phases[0].activities[0];
    await me.api.career.setActivityDone.mutate({ id: roadmap.id, activityId: first.id, done: true });
    expect((await me.api.career.roadmaps.query())[0].phases[0].activities[0].done).toBe(true);
  });

  it("T5: interview, answer, feedback, history", async () => {
    const me = await person("t5@example.test");
    const set = await me.api.interview.start.mutate({ topic: "React" });
    expect(set.questions).toHaveLength(5);

    const answered = await me.api.interview.answer.mutate({ id: set.id, index: 0, answer: "I built a dashboard with React hooks and context." });
    expect(answered.questions[0].feedback?.rating).toBe(4);
    expect(await me.api.interview.list.query()).toMatchObject([{ id: set.id }]);
  });

  it("T6: connect Gmail, set up, activate, queue, test send, tracker", async () => {
    const me = await person(ME);
    await me.api.profile.save.mutate(careerProfile);
    const resume = await me.api.resume.create.mutate(cv(["React", "JavaScript"]));
    await saveSettings({ ...(await getSettings()), requirePaid: false });

    const { url } = await me.api.gmail.connect.mutate();
    const state = new URL(url).searchParams.get("state");
    const back = await realFetch(`${me.base}/api/gmail/callback?state=${state}&code=abc`, { redirect: "manual" });
    const ticket = new URL(back.headers.get("location")!, me.base).searchParams.get("ticket")!;
    await me.api.gmail.finish.mutate({ ticket });
    expect(await me.api.gmail.status.query()).toMatchObject({ status: "connected", email: ME });

    // Off until the person turns it on.
    expect((await me.api.automation.overview.query()).rule.status).toBe("off");
    await me.api.automation.save.mutate({
      resumeId: resume.id, dailyLimit: 3, weeklyLimit: 10, startTime: "00:00", endTime: "23:59",
      timezone: "Asia/Kolkata", safeMode: true,
    });
    await me.api.hiring.save.mutate({
      title: "React Developer",
      company: "Acme",
      location: "Kochi",
      text: "We are hiring a React Developer at Acme, Kochi. Freshers welcome. Send your resume to jobs@acme.in",
      email: "jobs@acme.in",
    });
    await me.api.automation.activate.mutate({ consent: true });

    // Ten in the morning in India, tomorrow, then after the review delay.
    const morning = new Date(Date.now() + 86_400_000);
    morning.setUTCHours(4, 30, 0, 0);
    await runAutomation({ now: morning });
    expect(mail).toHaveLength(0);
    await runAutomation({ now: new Date(morning.getTime() + 31 * 60_000) });
    await runAutomation({ now: new Date(morning.getTime() + 90 * 60_000) });

    expect(mail).toHaveLength(1);
    expect(mail[0]).toContain(`To: ${ME}`);
    expect(mail[0]).not.toContain("To: jobs@acme.in");
    const [application] = await me.api.applications.list.query();
    expect(application.delivery).toMatchObject({ status: "sent", test: true, messageId: "gmail-1" });
    expect(application.status).not.toBe("applied");

    await me.api.automation.stop.mutate();
    expect((await me.api.automation.overview.query()).rule.status).toBe("off");
  });

  it("T7: pricing, test checkout, signed webhook, pass, usage", async () => {
    const me = await person("t7@example.test");
    const order = await me.api.billing.createCheckoutSession.mutate({ tier: "starter" });
    expect(order.amount).toBe((await me.api.billing.plans.query()).starter.pricePaise);

    // A made-up confirmation from the browser gives nothing.
    await expect(
      me.api.billing.verifyRazorpayPayment.mutate({ orderId: order.orderId, paymentId: "pay_x", signature: "forged" })
    ).rejects.toMatchObject(code("BAD_REQUEST"));
    expect((await me.api.billing.status.query()).plan).toBe("free");

    const body = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_journey", order_id: order.orderId, amount: order.amount, currency: "INR" } } },
    });
    const webhook = (secret: string) =>
      realFetch(`${me.base}/api/webhooks/razorpay`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex") },
        body,
      });
    expect((await webhook("wrong")).status).toBeGreaterThanOrEqual(400);
    expect((await webhook("whsec_test")).status).toBe(200);
    expect(await (await webhook("whsec_test")).json()).toMatchObject({ duplicate: true });

    const paid = await me.api.billing.status.query();
    expect(paid).toMatchObject({ plan: "pro", tier: "starter" });
    await me.api.resume.create.mutate(cv(["React"]));
    await me.api.applications.draft.mutate({ ...(await me.api.applications.create.mutate({ jobId: JOB })), questions: [] });
    expect((await me.api.billing.status.query()).remaining).toBe(paid.remaining - 1);
    expect(await me.api.billing.history.query()).toHaveLength(1);
  });

  it("T8: admin users, listings, payments, AI use, audit", async () => {
    const boss = await person("t8@example.test");
    await expect(boss.api.admin.users.query({})).rejects.toMatchObject(code("FORBIDDEN"));
    await setAdminClaim(boss.uid, true);
    const admin = client(boss.base, (await signIn("t8@example.test")).token);

    expect(JSON.stringify(await admin.admin.users.query({}))).toContain("t8@example.test");
    expect(JSON.stringify(await admin.admin.listings.query({}))).toContain("Kochi Softworks");
    expect((await admin.admin.payments.query()).length).toBeGreaterThan(0);
    expect((await admin.admin.usage.query()).totals.callsToday).toBeGreaterThan(0);

    await admin.admin.setAiPaused.mutate({ paused: true });
    await admin.admin.setAiPaused.mutate({ paused: false });
    expect(JSON.stringify(await admin.admin.audit.query())).toContain("ai.pause");
  });

  it("T9: export, delete the account, check it is gone", async () => {
    const me = await person("t9@example.test");
    await me.api.profile.save.mutate(careerProfile);
    await me.api.resume.create.mutate(cv(["React"]));
    await me.api.jobs.save.mutate({ id: JOB });

    const data = (await me.api.account.export.mutate()) as unknown as Record<string, unknown[]>;
    expect(data.resumes).toHaveLength(1);
    expect(data.savedJobs).toHaveLength(1);

    await me.api.account.delete.mutate({ confirm: "DELETE" });
    for (const collection of ["resumes", "savedJobs", "careerProfiles", "users"]) {
      const rows = await getStore().list<{ userId?: string; id?: string }>(collection);
      expect(rows.filter(row => row.userId === me.uid || row.id === me.uid)).toEqual([]);
    }
    await expect(signIn("t9@example.test")).rejects.toThrow(/EMAIL_NOT_FOUND|INVALID/);
    await expect(me.api.resume.list.query()).rejects.toMatchObject(code("UNAUTHORIZED"));
  });

  it("T10: guest, register, the guest visit is claimed once", async () => {
    const base = await app();
    const headers = { "x-guest-session-id": "guest-journey", "x-device-uid": "device-journey" };
    await client(base, undefined, headers).auth.me.query();
    await vi.waitFor(async () => expect(await getStore().get("guestSessions", "guest-journey")).toBeTruthy());

    const me = await person("t10@example.test");
    await me.api.auth.convertGuest.mutate({ guestSessionId: "guest-journey" });
    const other = await person("t10-other@example.test");
    await other.api.auth.convertGuest.mutate({ guestSessionId: "guest-journey" });

    expect(await getStore().get("guestSessions", "guest-journey")).toMatchObject({ converted: true, convertedUserId: me.uid });
  });
});
