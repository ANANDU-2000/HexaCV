import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { patchApplication, getApplication } from "./applications/store";
import { patchRule } from "./automation/access";
import { listItems } from "./automation/queue";
import { getSettings, saveSettings } from "./automation/settings";
import { runAutomation } from "./automation/worker";
import { scheduleSend, sendNow } from "./automation/manual";
import { sendOne } from "./automation/send";
import { getRule } from "./automation/access";
import type { PrepareDeps } from "./automation/prepare";
import * as db from "./db";
import { getPass } from "./billing/plans";
import { SEND_SCOPE, type GmailDeps } from "./gmail/client";
import { finishConnect, receiveCallback, startConnect } from "./gmail/connection";
import { removePost, savePost } from "./hiring/posts";
import { writeIndex, type IndexEntry } from "./jobs/jobIndex";
import { saveProfile } from "./jobs/profile";
import { appRouter } from "./routers";
import type { QueueItem } from "@shared/automation";
import { getStore, resetStoreForTests } from "./store";
import { changePerson, getPerson } from "./cloudApply/people";
import { NEEDS_PASS, sendAllowance } from "./automation/sendCredits";
import { emailsPerDay } from "./automation/usage";
import { EMPTY_PROFILE } from "@shared/jobs";
import { AI_BUDGET_MESSAGE, AI_DAY_MESSAGE, assertQuotaAllowed, logUsage, userSpendUsd } from "./usageTracker";

beforeAll(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost:3100/api/gmail/callback");
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 9).toString("base64"));
});
afterAll(() => vi.unstubAllEnvs());

const USER = "asha";
const ME = "asha@gmail.com";
/** Monday 10:00 in India. */
const MORNING = new Date("2027-01-04T04:30:00.000Z");
const later = (minutes: number, from = MORNING) => new Date(from.getTime() + minutes * 60_000);

const sent: string[] = [];
let sendAnswer: () => Response = () => new Response(JSON.stringify({ id: `msg-${sent.length}` }), { status: 200 });
let tokenAnswer: (() => Response) | null = null;
const idToken = `x.${Buffer.from(JSON.stringify({ email: ME })).toString("base64url")}.y`;
const gmail: GmailDeps = {
  fetch: (async (url: unknown, init?: RequestInit) => {
    if (String(url).includes("/token")) {
      return (
        tokenAnswer?.() ??
        new Response(JSON.stringify({ refresh_token: "r", access_token: "a", id_token: idToken, scope: SEND_SCOPE }))
      );
    }
    sent.push(Buffer.from(JSON.parse(String(init?.body)).raw, "base64url").toString());
    return sendAnswer();
  }) as typeof fetch,
};

const prepare: PrepareDeps = {
  draft: (userId, id) => patchApplication(userId, id, () => ({ draftedAt: "2027-01-04T00:00:00.000Z" })),
  compose: async () => ({ subject: "Application for React Developer", body: "Hello", source: "template" }),
};

const run = (now: Date) => runAutomation({ now, prepare, gmail });
/** Prepare, then run again once the review delay has passed. */
const prepareAndSend = async () => {
  await run(MORNING);
  return run(later(31));
};
const items = () => listItems(USER);
const caller = () =>
  appRouter.createCaller({ user: { id: USER, role: "user", name: "Asha", email: ME }, req: {}, res: {} } as unknown as TrpcContext);

const post = (company: string, over: { title?: string; email?: string } = {}) => {
  const email = over.email ?? `jobs@${company.toLowerCase()}.in`;
  return savePost(USER, {
    title: over.title ?? "React Developer",
    company,
    location: "Kochi",
    text: `We are hiring a ${over.title ?? "React Developer"} at ${company}, Kochi. Freshers welcome. Send your resume to ${email}`,
    sourceUrl: "",
    postedOn: null,
    deadline: "",
    salary: "",
    applyUrl: "",
    email,
    confirmEmail: false,
  });
};

async function setUp({ safeMode = false, dailyLimit = 3 } = {}) {
  resetStoreForTests();
  sent.length = 0;
  sendAnswer = () => new Response(JSON.stringify({ id: `msg-${sent.length}` }), { status: 200 });
  tokenAnswer = null;
  await db.syncUser({ id: USER, email: ME, name: "Asha", loginMethod: "password" } as Parameters<typeof db.syncUser>[0]);
  await db.createResume({
    id: "cv1",
    userId: USER,
    title: "CV",
    templateId: "classic-ats-blue",
    content: JSON.stringify({
      sections: [
        { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha Nair", email: ME, phone: "", location: "Kochi", links: [] } } },
        { id: "s", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Web", skills: ["React", "JavaScript"] }] } },
      ],
    }),
    jobDescriptionId: null,
  });
  const { updatedAt: _, ...profile } = EMPTY_PROFILE;
  await saveProfile(USER, { ...profile, skills: ["React", "JavaScript"], yearsExperience: 0, cities: ["Kochi"], targetRoles: ["React Developer"] });
  const state = new URL(await startConnect(USER)).searchParams.get("state")!;
  await finishConnect(USER, await receiveCallback(state, "code", gmail));
  await saveSettings({ ...(await getSettings()), requirePaid: false });
  await patchRule(USER, { resumeId: "cv1", safeMode, dailyLimit, status: "active", consentAt: MORNING.toISOString() });
}

describe("automatic sending", () => {
  beforeEach(() => setUp());

  it("waits for the review delay, sends once, and never again", async () => {
    await post("Acme");
    expect(await run(MORNING)).toEqual({ sent: 0, prepared: 1 });
    expect(await run(later(10))).toEqual({ sent: 0, prepared: 0 });
    expect(await run(later(31))).toEqual({ sent: 1, prepared: 0 });
    expect(await run(later(60))).toEqual({ sent: 0, prepared: 0 });
    await run(later(24 * 60));

    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("To: jobs@acme.in");
    expect(sent[0]).toContain('filename="Asha-Nair-Acme-CV.pdf"');
    const [item] = await items();
    expect(item).toMatchObject({ status: "sent", messageId: "msg-1" });
    const app = await getApplication(USER, item.applicationId);
    expect(app.status).toBe("applied");
    expect(app.delivery).toMatchObject({ status: "sent", messageId: "msg-1", test: false });
  });

  it("in safe mode sends only to the person, and does not count as applied", async () => {
    await setUp({ safeMode: true });
    await post("Acme");
    await prepareAndSend();
    expect(sent[0]).toContain(`To: ${ME}`);
    expect(sent[0]).not.toContain("To: jobs@acme.in");
    const [item] = await items();
    expect(item.test).toBe(true);
    expect((await getApplication(USER, item.applicationId)).status).toBe("ready");
  });

  it("does not mail the same role or address twice", async () => {
    await post("Acme");
    await post("Acme");
    await post("Acme", { title: "React Engineer", email: "jobs@acme.in" });
    await prepareAndSend();
    await run(later(90));
    expect(sent).toHaveLength(1);
  });

  it("keeps to the daily limit", async () => {
    await setUp({ dailyLimit: 1 });
    await post("Acme");
    await post("Globex");
    await prepareAndSend();
    await run(later(120));
    expect(sent).toHaveLength(1);
    // The next day there is room again.
    await run(later(24 * 60));
    await run(later(24 * 60 + 31));
    expect(sent).toHaveLength(2);
  });

  it("holds an email that falls outside sending hours", async () => {
    await post("Acme");
    const evening = new Date("2027-01-04T15:00:00.000Z");
    await run(evening);
    await run(later(60, evening));
    expect(sent).toHaveLength(0);
    const [item] = await items();
    expect(item.scheduledAt).toBe("2027-01-05T03:30:00.000Z");
  });

  it("moves one email to a time the person picks, inside their hours", async () => {
    await post("Acme");
    // The router reads the real clock, so the times here are taken from it.
    await run(new Date());
    const [item] = await items();
    const day = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const at = `${day}T06:00:00.000Z`;
    await expect(caller().automation.reschedule({ id: item.id, at })).resolves.toEqual({ scheduledAt: at });
    expect((await items())[0].scheduledAt).toBe(at);
    await expect(caller().automation.reschedule({ id: item.id, at: `${day}T20:00:00.000Z` })).rejects.toThrow(/Pick a time in those hours/);
    await expect(caller().automation.reschedule({ id: item.id, at: "2020-01-01T06:00:00.000Z" })).rejects.toThrow(/later than now/);
  });

  it("gives waiting emails new times when the hours change", async () => {
    await post("Acme");
    await post("Globex");
    await run(new Date());
    const rule = (await caller().automation.overview()).rule;
    const { status: _s, consentAt: _c, confirmedAt: _f, note: _n, updatedAt: _u, ...rules } = rule;
    await caller().automation.save({ ...rules, startTime: "20:00", endTime: "22:00" });
    const times = (await items()).map(i => i.scheduledAt.slice(11, 16)).sort();
    expect(times).toHaveLength(2);
    expect(new Set(times).size).toBe(2);
    expect(times.every(t => t >= "14:30" && t < "16:30")).toBe(true);
  });

  it("sends nothing while paused, and stop cancels what is waiting", async () => {
    await post("Acme");
    await run(MORNING);
    await caller().automation.pause();
    await run(later(31));
    expect(sent).toHaveLength(0);
    await expect(caller().automation.stop()).resolves.toEqual({ cancelled: 1 });
    expect((await items())[0].status).toBe("cancelled");
  });

  it("can cancel one email before it goes", async () => {
    await post("Acme");
    await run(MORNING);
    const [item] = await items();
    await caller().automation.cancel({ id: item.id });
    await run(later(31));
    expect(sent).toHaveLength(0);
    expect(await items()).toHaveLength(1);
  });

  it("cancels when the post is deleted", async () => {
    const saved = await post("Acme");
    await run(MORNING);
    await removePost(USER, saved.id);
    await run(later(31));
    expect(sent).toHaveLength(0);
    expect((await items())[0]).toMatchObject({ status: "cancelled", error: "You deleted the post." });
  });

  it("never prepares a senior role for a fresher", async () => {
    await post("Acme", { title: "Senior React Developer" });
    await run(MORNING);
    expect(await items()).toEqual([]);
  });

  it("pauses when Gmail access has ended, without losing the email", async () => {
    await post("Acme");
    await run(MORNING);
    tokenAnswer = () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 });
    await run(later(31));
    expect(sent).toHaveLength(0);
    expect((await items())[0]).toMatchObject({ status: "scheduled", attempts: 0 });
    expect((await caller().automation.overview()).rule.status).toBe("paused");
    await expect(caller().automation.resume()).rejects.toThrow(/Connect Gmail/);
  });

  it("records a refusal as failed, never as sent", async () => {
    sendAnswer = () => new Response(JSON.stringify({ error: { message: "Invalid" } }), { status: 400 });
    await post("Acme");
    await prepareAndSend();
    const [item] = await items();
    expect(item).toMatchObject({ status: "failed", sentAt: null, messageId: null });
    expect((await getApplication(USER, item.applicationId)).status).toBe("ready");
  });

  it("does not call an accepted email failed when recording it breaks", async () => {
    await post("Acme");
    await run(MORNING);
    const store = getStore();
    const real = store.transaction.bind(store);
    // The database fails once, right after Gmail has taken the email.
    sendAnswer = () => {
      vi.spyOn(store, "transaction").mockRejectedValueOnce(new Error("database away")).mockImplementation(real);
      return new Response(JSON.stringify({ id: "msg-1" }), { status: 200 });
    };
    expect(await run(later(31))).toEqual({ sent: 1, prepared: 0 });
    vi.restoreAllMocks();

    const [item] = await items();
    expect(item.status).not.toBe("failed");
    const app = await getApplication(USER, item.applicationId);
    expect(app.delivery).toMatchObject({ status: "sent", messageId: "msg-1" });
    expect(app.status).toBe("applied");

    await run(later(60));
    expect((await items())[0].status).toBe("check");
    expect(sent).toHaveLength(1);
  });

  it("never resends when it is unclear whether the email went", async () => {
    sendAnswer = () => new Response("{}", { status: 500 });
    await post("Acme");
    await prepareAndSend();
    await run(later(120));
    await run(later(24 * 60));
    expect(sent).toHaveLength(1);
    expect((await items())[0].status).toBe("check");
  });

  it("asks for authorisation again before writing to employers", async () => {
    await setUp({ safeMode: true });
    const { rule } = await caller().automation.overview();
    const { status: _, consentAt: __, note: ___, updatedAt: ____, ...rules } = rule;
    await expect(caller().automation.save({ ...rules, safeMode: false })).resolves.toMatchObject({ needsActivation: true });
    await post("Acme");
    await prepareAndSend();
    expect(sent).toHaveLength(0);
  });

  it("goes from tests to employers on one yes, without sending a waiting test", async () => {
    await setUp({ safeMode: true });
    await post("Acme");
    await run(MORNING);
    await caller().automation.goLive({ consent: true });
    expect(await getRule(USER)).toMatchObject({ safeMode: false, status: "active" });
    expect((await items())[0]).toMatchObject({ test: true, status: "cancelled" });
    await run(later(5));
    await run(later(40));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("To: jobs@acme.in");
  });

  it("does not go to employers while tests are kept on for everyone, or before setup", async () => {
    await setUp({ safeMode: true });
    await saveSettings({ ...(await getSettings()), forceSafeMode: true });
    await expect(caller().automation.goLive({ consent: true })).rejects.toThrow("paused for now");
    await saveSettings({ ...(await getSettings()), forceSafeMode: false });
    await patchRule(USER, { status: "off", consentAt: null });
    await expect(caller().automation.goLive({ consent: true })).rejects.toThrow("Set up");
    expect((await getRule(USER)).safeMode).toBe(true);
  });

  it("marks the application applied when the person finds the unclear email in Sent", async () => {
    sendAnswer = () => new Response("{}", { status: 500 });
    await post("Acme");
    await prepareAndSend();
    const [item] = await items();
    await caller().automation.resolve({ id: item.id, sent: true });
    expect((await getApplication(USER, item.applicationId)).status).toBe("applied");
  });

  it("retries a busy Gmail a limited number of times", async () => {
    sendAnswer = () => new Response(JSON.stringify({ error: { message: "slow" } }), { status: 429 });
    await post("Acme");
    await run(MORNING);
    for (const minutes of [31, 50, 90, 120, 180]) await run(later(minutes));
    expect(sent).toHaveLength(3);
    expect((await items())[0]).toMatchObject({ status: "failed", attempts: 3 });
  });

  it("treats an interrupted send as unclear", async () => {
    await post("Acme");
    await run(MORNING);
    const [item] = await items();
    await getStore().set("automationQueue", item.id, { ...item, status: "sending", claimedAt: later(20).toISOString() });
    await run(later(31));
    await run(later(40));
    expect(sent).toHaveLength(0);
    expect((await items())[0].status).toBe("check");
  });

  it("sends to the address a current listing gives, and skips old listings", async () => {
    const entry = (id: string, company: string, postedAt: string): IndexEntry => ({
      id, title: "React Developer", company, location: "Kochi", cities: ["Kochi"], workMode: "onsite", level: "entry",
      minYears: 0, isTech: true, skills: ["React"], employmentType: null, salary: null, postedAt, source: "lever",
      publisher: null, applyUrl: "https://example.com/a", applyEmail: `careers@${company.toLowerCase()}.in`,
      firstSeenAt: postedAt, lastSeenAt: postedAt, sourceId: "s", dedupeKey: id, contentHash: id, hidden: false,
    });
    const rows = [entry("a".repeat(32), "Fresh", "2027-01-03T00:00:00.000Z"), entry("b".repeat(32), "Stale", "2026-10-01T00:00:00.000Z")];
    await writeIndex(rows);
    for (const row of rows) await getStore().set("jobs", row.id, { ...row, description: "React role. Send your resume to us.", status: "open" });
    await prepareAndSend();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("To: careers@fresh.in");
  });

  it("asks once before using an address a listing only names, then remembers", async () => {
    const posted = "2027-01-03T00:00:00.000Z";
    const entry = (n: string, title: string, over: Partial<IndexEntry> = {}): IndexEntry => ({
      id: n.repeat(32), title, company: "Acme", location: "Kochi", cities: ["Kochi"], workMode: "onsite", level: "entry",
      minYears: 0, isTech: true, skills: ["React"], employmentType: null, salary: null, postedAt: posted, source: "technopark",
      publisher: "Technopark", applyUrl: "https://example.com/a", applyEmail: "hr@acme.in", emailBasis: "contact",
      firstSeenAt: posted, lastSeenAt: posted, sourceId: "s", dedupeKey: n, contentHash: n, hidden: false, ...over,
    });
    const add = async (rows: IndexEntry[]) => {
      await writeIndex(rows);
      for (const row of rows) await getStore().set("jobs", row.id, { ...row, description: "React role.", status: "open" });
    };
    const first = entry("a", "React Developer");
    await add([first]);
    await prepareAndSend();
    expect(sent).toHaveLength(0);
    const [asked] = await items();
    expect(asked.status).toBe("confirm");
    expect((await caller().automation.overview()).counts.asking).toBe(1);

    await caller().automation.confirm({ id: asked.id });
    await run(new Date(Math.max(Date.now(), MORNING.getTime()) + 3 * 86_400_000));
    expect(sent[0]).toContain("To: hr@acme.in");

    // The same company, source and address is not asked about again, even a month later.
    const next = later(40 * 24 * 60);
    const day = new Date(next.getTime() - 86_400_000).toISOString();
    await add([entry("b", "Junior React Developer", { postedAt: day })]);
    await run(next);
    expect((await items()).find(i => i.jobId === "b".repeat(32))?.status).toBe("scheduled");
  });

  it("withdraws the question when the listing closes", async () => {
    const posted = "2027-01-03T00:00:00.000Z";
    const row: IndexEntry = {
      id: "c".repeat(32), title: "React Developer", company: "Beta", location: "Kochi", cities: ["Kochi"], workMode: "onsite",
      level: "entry", minYears: 0, isTech: true, skills: ["React"], employmentType: null, salary: null, postedAt: posted,
      source: "technopark", publisher: "Technopark", applyUrl: "https://example.com/a", applyEmail: "hr@beta.in",
      emailBasis: "contact", closesAt: "2027-01-05", firstSeenAt: posted, lastSeenAt: posted, sourceId: "s",
      dedupeKey: "c", contentHash: "c", hidden: false,
    };
    await writeIndex([row]);
    await getStore().set("jobs", row.id, { ...row, description: "React role.", status: "open" });
    await run(MORNING);
    expect((await items())[0].status).toBe("confirm");
    await run(later(3 * 24 * 60));
    expect((await items())[0]).toMatchObject({ status: "cancelled", error: "The closing date has passed." });
  });

  const list = async (rows: Array<[string, string, Partial<IndexEntry>?]>) => {
    const posted = "2027-01-03T00:00:00.000Z";
    const entries = rows.map(([n, title, over]): IndexEntry => ({
      id: n.repeat(32), title, company: "Acme", location: "Kochi", cities: ["Kochi"], workMode: "onsite", level: "entry",
      minYears: 0, isTech: true, skills: ["React", "JavaScript"], employmentType: null, salary: null, postedAt: posted,
      source: "technopark", publisher: null, applyUrl: "https://example.com/a", applyEmail: `${n}@acme.in`,
      emailBasis: "asked", firstSeenAt: posted, lastSeenAt: posted, sourceId: "s", dedupeKey: n, contentHash: n,
      hidden: false, ...over,
    }));
    await writeIndex(entries);
    for (const e of entries) await getStore().set("jobs", e.id, { ...e, description: "Send your resume to us.", status: "open" });
  };

  it("takes an entry-level job in the same line of work, after exact matches", async () => {
    const jobs: Array<[string, string, Partial<IndexEntry>?]> = [
      ["a", "MERN Stack Trainee", { company: "Mern" }],
      ["b", "Sales Trainee", { company: "Sales" }],
      ["c", "Software Developer", { company: "Senior", level: "senior", minYears: 5 }],
      ["d", "Web Developer", { company: "Thin", skills: ["React", "Java", "Go", "AWS"] }],
      ["f", "ColdFusion Developer", { company: "Other", skills: ["React", "JavaScript", "ColdFusion"] }],
      ["e", "Junior React Developer", { company: "Exact" }],
    ];
    await list(jobs);
    await run(MORNING);
    expect((await items()).map(i => i.company).sort()).toEqual(["Exact", "Mern"]);
    // With room for one only, the job that names the target role goes first.
    await setUp({ dailyLimit: 1 });
    await list(jobs);
    await run(MORNING);
    expect((await items()).map(i => i.company)).toEqual(["Exact"]);
  });

  it("uses a job up to 30 days old while the company still lists it, but not one from a search site", async () => {
    const posted = (days: number) => new Date(Math.max(Date.now(), MORNING.getTime()) - days * 86_400_000).toISOString();
    await list([
      ["a", "React Developer", { company: "Listed", postedAt: posted(20) }],
      ["b", "React Developer", { company: "Searched", source: "jooble", postedAt: posted(20) }],
      ["c", "React Developer", { company: "Old", postedAt: posted(45) }],
    ]);
    expect((await caller().automation.jobs()).matched.map(j => j.company)).toEqual(["Listed"]);
  });

  it("offers the job name that would let the most jobs in", async () => {
    await list([
      ["a", "Backend Developer", { company: "One", skills: ["Go"] }],
      ["b", "Backend Developer", { company: "Two", skills: ["Go"] }],
      ["c", "Web Developer", { company: "Three", skills: ["Go"] }],
    ]);
    expect((await caller().automation.overview()).review.addRole).toEqual({ role: "Backend Developer", count: 2 });
  });

  it("counts what it found and says why the rest was left out", async () => {
    await list([
      ["a", "React Developer", { company: "Open" }],
      ["b", "React Developer", { company: "Far", cities: ["Chennai"], location: "Chennai" }],
      ["c", "Senior React Developer", { company: "Senior", level: "senior", minYears: 6 }],
      ["d", "Sales Executive", { company: "Unrelated", skills: ["Excel"] }],
    ]);
    const { review } = await caller().automation.overview();
    expect(review).toMatchObject({ found: 3, suitable: 1, addCity: { city: "Chennai", count: 1 } });
    expect(review.leftOut.map(r => r.reason).sort()).toEqual(["experience", "place"]);

    // Once it has gone it still counts as one they could apply to; a "no" moves it out.
    await run(MORNING);
    const [item] = await items();
    await caller().automation.cancel({ id: item.id });
    const after = await caller().automation.jobs();
    expect(after.matched).toEqual([]);
    expect(after.leftOut.find(j => j.company === "Open")?.reason).toBe("declined");
  });

  it("keeps to the person's own monthly limit", async () => {
    await patchRule(USER, { monthlyLimit: 1 });
    await post("Acme");
    await post("Globex");
    await prepareAndSend();
    await run(later(24 * 60));
    expect(sent).toHaveLength(1);
  });

  it("pauses when two emails come back in a week", async () => {
    await post("Acme");
    await post("Globex");
    await run(MORNING);
    const [one, two] = await items();
    // The router reads the real clock.
    for (const item of [one, two]) await getStore().set("automationQueue", item.id, { ...item, status: "sent", sentAt: new Date().toISOString() });
    await caller().automation.bounced({ id: one.id });
    expect((await getRule(USER)).status).toBe("active");
    await caller().automation.bounced({ id: two.id });
    expect(await getRule(USER)).toMatchObject({ status: "paused", note: expect.stringContaining("2 emails came back") });
  });

  it("marks a bounced email, and asks again before using that address", async () => {
    await list([["a", "React Developer", { company: "Beta", applyEmail: "hr@beta.in", emailBasis: "contact" }]]);
    await run(MORNING);
    const [asked] = await items();
    await caller().automation.confirm({ id: asked.id });
    await run(new Date(Math.max(Date.now(), MORNING.getTime()) + 3 * 86_400_000));
    expect(sent).toHaveLength(1);
    expect(await getStore().list("confirmedContacts", {})).toHaveLength(1);

    await caller().automation.bounced({ id: asked.id });
    const [item] = await items();
    expect(item.status).toBe("sent");
    expect(item.bouncedAt).toBeTruthy();
    expect((await getApplication(USER, item.applicationId)).status).toBe("ready");
    expect(await getStore().list("confirmedContacts", {})).toHaveLength(0);
  });

  it("waits for a yes when the listing asks for salary or notice period", async () => {
    await list([["a", "React Developer", { company: "Beta" }]]);
    await getStore().set("jobs", "a".repeat(32), {
      ...(await getStore().get<object>("jobs", "a".repeat(32))),
      description: "Send your resume to us with your notice period and expected salary.",
    });
    await run(MORNING);
    await run(later(24 * 60));
    expect(sent).toHaveLength(0);
    expect(await items()).toMatchObject([{ status: "confirm", askFor: "details" }]);
  });

  it("remembers that the roles and places were checked", async () => {
    await caller().automation.confirmProfile();
    expect((await caller().automation.overview()).rule.confirmedAt).toBeTruthy();
  });

  it("keeps to the limit for 30 days", async () => {
    await saveSettings({ ...(await getSettings()), maxMonthlyLimit: 1 });
    await post("Acme");
    await post("Globex");
    await prepareAndSend();
    await run(later(24 * 60));
    await run(later(48 * 60));
    expect(sent).toHaveLength(1);
    expect((await caller().automation.overview()).rule.note).toBe("You've reached the 1 emails allowed in 30 days.");
  });

  it("does not let two sends at once pass the daily limit", async () => {
    await post("Acme");
    await post("Globex");
    await run(MORNING);
    const [one, two] = await items();
    const rule = { ...(await getRule(USER)), dailyLimit: 1 };
    const settings = await getSettings();
    const send = (item: typeof one) => sendOne(item, rule, settings, later(31), gmail);
    await Promise.all([send(one), send(two)]);
    await send(two);
    expect(sent).toHaveLength(1);
  });

  it("applies once per role, however the source writes the company or the address", async () => {
    await list([["a", "React Developer", { company: "Acme Pvt Ltd" }]]);
    await prepareAndSend();
    expect(sent).toHaveLength(1);
    await list([["b", "React Developer", { company: "Acme" }]]);
    await run(later(24 * 60));
    await run(later(48 * 60));
    expect(sent).toHaveLength(1);
    expect(await items()).toHaveLength(1);
  });

  it("does not queue a role the person cancelled, from any address", async () => {
    await post("Acme");
    await run(MORNING);
    await caller().automation.cancel({ id: (await items())[0].id });
    await post("Acme", { email: "hr@acme.in" });
    await run(later(60));
    expect(await items()).toHaveLength(1);
  });

  it("writes the application again when the CV changes, and never sends the old one", async () => {
    await post("Acme");
    await run(MORNING);
    const [before] = await items();
    const resume = (await db.getResume("cv1"))!;
    await db.updateResume("cv1", USER, { content: resume.content.replace('"JavaScript"', '"TypeScript"') });
    expect(await run(later(31))).toEqual({ sent: 0, prepared: 1 });
    const [after] = await items();
    expect(after).toMatchObject({ id: before.id, status: "scheduled" });
    const app = await getApplication(USER, after.applicationId);
    expect(JSON.stringify(app.sections)).toContain("TypeScript");
    await run(later(90));
    expect(sent).toHaveLength(1);
  });

  it("cancels what is waiting when Gmail is disconnected, and can prepare it again", async () => {
    await post("Acme");
    await run(MORNING);
    vi.stubGlobal("fetch", async () => new Response("{}"));
    await caller().gmail.disconnect();
    vi.unstubAllGlobals();
    expect((await items())[0]).toMatchObject({ status: "cancelled", error: "You disconnected Gmail." });
    expect((await getRule(USER)).status).toBe("paused");
    await run(later(60));
    expect(sent).toHaveLength(0);

    const state = new URL(await startConnect(USER)).searchParams.get("state")!;
    await finishConnect(USER, await receiveCallback(state, "code", gmail));
    await patchRule(USER, { status: "active" });
    await run(later(120));
    await run(later(160));
    expect(sent).toHaveLength(1);
  });

  it("stops preparing when the person's AI allowance is used up", async () => {
    await logUsage({ stage: "cover_letter", provider: "x", model: "m", userId: USER, tokensIn: 1, tokensOut: 1, costUsd: 5, latencyMs: 1, status: "success" });
    await post("Acme");
    await run(MORNING);
    expect(await items()).toEqual([]);
    expect((await getRule(USER)).note).toBe(AI_BUDGET_MESSAGE);
    await expect(assertQuotaAllowed({ userId: USER, planTier: "paid" })).rejects.toThrow(AI_BUDGET_MESSAGE);
    await expect(assertQuotaAllowed({ userId: "someone-else", planTier: "paid" })).resolves.toBeTruthy();
    expect(await userSpendUsd(USER, new Date(Date.now() + 31 * 86_400_000))).toBe(0);
  });

  it("says when today's AI limit is used up, and starts no application", async () => {
    vi.stubEnv("AI_QUOTA_PAID", "0");
    vi.stubEnv("AI_QUOTA_FREE", "0");
    await post("Acme");
    await run(MORNING);
    expect(await items()).toEqual([]);
    expect((await getRule(USER)).note).toBe(AI_DAY_MESSAGE);
    vi.stubEnv("AI_QUOTA_PAID", "200");
    vi.stubEnv("AI_QUOTA_FREE", "20");
  });

  it("writes a job the person said yes to first, leaves a skipped one alone, and undo brings it back", async () => {
    const first = await post("Acme");
    const second = await post("Bolt");
    const skipped = await post("Corex");
    const pick = (postId: string, yes: boolean | null) => caller().automation.pick({ jobId: null, postId, yes });
    await pick(skipped.id, false);
    await pick(first.id, true);
    expect((await caller().automation.overview()).review.toPick).toBe(1);
    expect((await caller().automation.jobs()).matched.filter(j => !j.picked).map(j => j.company)).toEqual(["Bolt"]);
    expect(sent).toHaveLength(0);

    await pick(first.id, null);
    await pick(second.id, true);
    await saveSettings({ ...(await getSettings()), maxDailyLimit: 1 });
    await run(MORNING);
    expect((await items()).map(i => i.company)).toEqual(["Bolt"]);
    // Acme is still to answer; Bolt is in line, so it isn't asked about again.
    expect((await caller().automation.overview()).review.toPick).toBe(1);

    await saveSettings({ ...(await getSettings()), maxDailyLimit: 10 });
    await run(later(24 * 60));
    expect((await items()).map(i => i.company).sort()).toEqual(["Acme", "Bolt"]);
    await pick(skipped.id, null);
    await run(later(48 * 60));
    expect((await items()).map(i => i.company)).toContain("Corex");
  });

  it("refuses a pick for a job that is gone", async () => {
    await expect(caller().automation.pick({ jobId: "gone", postId: null, yes: true })).rejects.toThrow(/isn't open/);
  });

  it("needs a pass once the free ones are used", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await changePerson(USER, MORNING, () => ({ freeUsed: 5 }));
    await post("Acme");
    await run(MORNING);
    expect(await items()).toEqual([]);
    expect((await caller().automation.overview()).rule.note).toBe(NEEDS_PASS);
  });

  it("is off until the person authorises it", async () => {
    await patchRule(USER, { status: "off", consentAt: null });
    await post("Acme");
    await run(MORNING);
    expect(await items()).toEqual([]);
    await caller().automation.activate({ consent: true });
    await run(MORNING);
    expect(await items()).toHaveLength(1);
  });

  it("removes queue, rules and activity with the account", async () => {
    await post("Acme");
    await run(MORNING);
    const { deleteAccountData } = await import("./account/data");
    await deleteAccountData(USER);
    for (const collection of ["automationQueue", "automationLog", "automationRules", "gmailConnections", "hiringPosts"]) {
      expect(await getStore().list(collection)).toEqual([]);
    }
  });
});

/** An application for a hiring post, with its email written, ready to send by hand. */
async function ready(company: string, over: { email?: string } = {}) {
  const saved = await post(company, over);
  const { id } = await caller().applications.create({ postId: saved.id });
  await patchApplication(USER, id, () => ({ email: { subject: "Application", body: "Hello", source: "template" } }));
  return id;
}

describe("sending it yourself", () => {
  beforeEach(async () => {
    await setUp();
    // Auto Apply was never switched on.
    await patchRule(USER, { status: "off", consentAt: null });
  });

  it("sends at once, at any hour, records it and leaves Auto Apply alone", async () => {
    const id = await ready("Acme");
    const night = new Date("2027-01-04T20:00:00.000Z");
    await sendNow(USER, id, false, night, gmail);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("To: jobs@acme.in");
    expect((await getApplication(USER, id)).status).toBe("applied");
    expect(await getRule(USER)).toMatchObject({ status: "off", consentAt: null, safeMode: false });
    await expect(sendNow(USER, id, false, later(5), gmail)).rejects.toThrow("already");
    expect(sent).toHaveLength(1);
  });

  it("can test to the person first and then send for real", async () => {
    const id = await ready("Acme");
    await sendNow(USER, id, true, MORNING, gmail);
    expect(sent[0]).toContain(`To: ${ME}`);
    expect((await getApplication(USER, id)).status).toBe("ready");
    await sendNow(USER, id, true, later(1), gmail);
    await sendNow(USER, id, false, later(2), gmail);
    expect(sent).toHaveLength(3);
    expect(sent[2]).toContain("To: jobs@acme.in");
  });

  it("needs a pass once the free ones are used", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await changePerson(USER, MORNING, () => ({ freeUsed: 5 }));
    const id = await ready("Acme");
    await expect(sendNow(USER, id, false, MORNING, gmail)).rejects.toThrow(NEEDS_PASS);
    await expect(sendNow(USER, id, true, MORNING, gmail)).rejects.toThrow(NEEDS_PASS);
    expect(sent).toHaveLength(0);
    expect(await items()).toEqual([]);
  });

  it("uses a pass send only when Gmail accepts a real email", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await db.updateSubscription(USER, "starter");
    const id = await ready("Acme");
    await sendNow(USER, id, true, MORNING, gmail);
    expect((await getPass(USER))?.sent).toBe(0);
    await sendNow(USER, id, false, later(1), gmail);
    const pass = await getPass(USER);
    expect(pass).toMatchObject({ tier: "starter", sends: 50, sent: 1, sendsPerDay: 20 });
    expect(await getStore().list("sendCharges")).toHaveLength(1);
  });

  it("uses no send when Gmail refuses or doesn't confirm", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await db.updateSubscription(USER, "starter");
    sendAnswer = () => new Response("bad request", { status: 400 });
    await expect(sendNow(USER, await ready("Acme"), false, MORNING, gmail)).rejects.toThrow();
    expect((await getPass(USER))?.sent).toBe(0);
    expect(await getStore().list("sendCharges")).toEqual([]);
  });

  it("stops when the pass has no sends left, and keeps unused sends for the next pass", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await db.updateSubscription(USER, "starter");
    const pass = (await getPass(USER))!;
    await getStore().set("subscriptions", USER, { ...pass, sends: 1, sent: 0 });
    await sendNow(USER, await ready("Acme"), false, MORNING, gmail);
    await expect(sendNow(USER, await ready("Beta"), false, later(1), gmail)).rejects.toThrow("no Auto Apply sends left");
    expect(sent).toHaveLength(1);
    // An ended pass with sends left over carries them into the next one.
    await getStore().set("subscriptions", USER, { ...(await getPass(USER))!, sends: 5, sent: 2, endDate: new Date(Date.now() - 1000) });
    await db.updateSubscription(USER, "starter");
    expect(await getPass(USER)).toMatchObject({ sends: 53, sent: 0 });
  });

  it("gives five free sends, one by one, and no more when two go at once", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await sendNow(USER, await ready("Acme"), false, MORNING, gmail);
    expect((await getPerson(USER, MORNING)).freeUsed).toBe(1);
    await changePerson(USER, MORNING, () => ({ freeUsed: 4 }));
    const two = [await ready("Beta"), await ready("Gamma")];
    await Promise.allSettled(two.map(id => sendNow(USER, id, false, later(1), gmail)));
    expect(sent).toHaveLength(2);
    expect((await getPerson(USER, MORNING)).freeUsed).toBe(5);
  });

  it("counts cloud and Fast Apply forms in the same day", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await db.updateSubscription(USER, "starter");
    await changePerson(USER, MORNING, () => ({ sentToday: 4, fastToday: 16 }));
    await expect(sendNow(USER, await ready("Acme"), false, MORNING, gmail)).rejects.toThrow("20 applications a day");
    await sendNow(USER, await ready("Beta"), false, later(24 * 60), gmail);
    expect(sent).toHaveLength(1);
  });

  it("starts a new Gmail at 5 a day, then 10, then 20", async () => {
    const gone = (days: number) => [{ test: false, sentAt: later(-days * 24 * 60).toISOString() }] as QueueItem[];
    expect([[], gone(6), gone(7), gone(13), gone(14)].map(list => emailsPerDay(list, MORNING))).toEqual([5, 5, 10, 10, 20]);
    await patchRule(USER, { dailyLimit: 20, weeklyLimit: 140 });
    for (const n of ["A1", "B1", "C1", "D1", "E1"]) await sendNow(USER, await ready(n), false, MORNING, gmail);
    await expect(sendNow(USER, await ready("F1"), false, later(1), gmail)).rejects.toThrow("up to 5 emails a day");
    expect(sent).toHaveLength(5);
  });

  it("gives an older pass the new daily number, and nothing once it has ended", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await db.updateSubscription(USER, "pro");
    const { raised: _, ...old } = (await getPass(USER))!;
    for (const [was, now] of [[5, 20], [10, 35], [15, 50], [20, 50]]) {
      await getStore().set("subscriptions", USER, { ...old, sends: 100, sent: 30, sendsPerDay: was });
      expect(await sendAllowance(USER, { requirePaid: true })).toEqual({ perDay: now, left: 70, other: 0 });
    }
    await changePerson(USER, new Date(), () => ({ freeUsed: 5 }));
    await getStore().set("subscriptions", USER, { ...old, sends: 100, sent: 30, endDate: new Date(Date.now() - 1000) });
    expect((await sendAllowance(USER, { requirePaid: true })).left).toBe(0);
  });

  it("holds to the plan's daily cap even when the person's own limit is higher", async () => {
    await saveSettings({ ...(await getSettings()), requirePaid: true });
    await patchRule(USER, { dailyLimit: 10 });
    await db.updateSubscription(USER, "starter");
    const pass = (await getPass(USER))!;
    await getStore().set("subscriptions", USER, { ...pass, sendsPerDay: 1 });
    await sendNow(USER, await ready("Acme"), false, MORNING, gmail);
    await expect(sendNow(USER, await ready("Beta"), false, later(1), gmail)).rejects.toThrow("1 applications a day");
    expect(sent).toHaveLength(1);
  });

  it("holds a scheduled email while paused, and Stop all cancels it", async () => {
    const id = await ready("Acme");
    await scheduleSend(USER, id, later(60), MORNING);
    await patchRule(USER, { status: "paused" });
    await run(later(90));
    expect(sent).toHaveLength(0);
    await patchRule(USER, { status: "off" });
    await run(later(91));
    expect(sent).toHaveLength(1);

    const other = await ready("Beta");
    await scheduleSend(USER, other, later(200), later(100));
    await caller().automation.stop();
    expect((await items()).find(i => i.applicationId === other)?.status).toBe("cancelled");
    await run(later(300));
    expect(sent).toHaveLength(1);
  });

  it("takes over the email Auto Apply had waiting for that job", async () => {
    await patchRule(USER, { status: "active", consentAt: MORNING.toISOString() });
    await post("Acme");
    await run(MORNING);
    const [waiting] = await items();
    await sendNow(USER, waiting.applicationId, false, later(1), gmail);
    await run(later(60));
    expect(sent).toHaveLength(1);
    expect(await items()).toHaveLength(1);
  });

  it("refuses a second mail to the same address and stops at the daily limit", async () => {
    await patchRule(USER, { dailyLimit: 2 });
    await sendNow(USER, await ready("Acme"), false, MORNING, gmail);
    const twin = await ready("Acme Labs", { email: "jobs@acme.in" });
    await expect(sendNow(USER, twin, false, later(1), gmail)).rejects.toThrow("last 30 days");
    await sendNow(USER, await ready("Beta"), false, later(2), gmail);
    await expect(sendNow(USER, await ready("Gamma"), false, later(3), gmail)).rejects.toThrow("limit of 2");
    expect(sent).toHaveLength(2);
  });

  it("asks before sending to a listing that limits who may work there", async () => {
    const id = await ready("Acme");
    await patchApplication(USER, id, app => ({ job: { ...app.job, description: `US citizens only. ${app.job.description}` } }));
    await expect(sendNow(USER, id, false, MORNING, gmail)).rejects.toThrow("who may work there");
    expect(sent).toHaveLength(0);
    await sendNow(USER, id, false, MORNING, gmail, true);
    expect(sent).toHaveLength(1);
  });

  it("says why a send failed, and it can be tried again", async () => {
    const id = await ready("Acme");
    sendAnswer = () => new Response(JSON.stringify({ error: { message: "bad request" } }), { status: 400 });
    await expect(sendNow(USER, id, false, MORNING, gmail)).rejects.toThrow();
    expect((await items())[0].status).toBe("failed");
    expect((await getApplication(USER, id)).status).toBe("ready");
    sendAnswer = () => new Response(JSON.stringify({ id: "ok" }), { status: 200 });
    await sendNow(USER, id, false, later(1), gmail);
    expect((await items())[0].status).toBe("sent");
  });
});
