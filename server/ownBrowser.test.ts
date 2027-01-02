/** Giving forms to our own browser: one taker, one report, the backup, and the limits. */
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApplication, getApplication } from "./applications/store";
import type { Driver, RunResult } from "./cloudApply/browser";
import type { StartTask } from "./cloudApply/jobs";
import { registerBrowserRuns } from "./cloudApply/routes";
import { cloudState, consent, forgetFilledForm, getCloudRecord, listForms, liveForm, monthUsage, runCloudApply, saveCloudSettings, takeReport } from "./cloudApply/service";
import * as db from "./db";
import { getStore, resetStoreForTests } from "./store";

const USER = "asha";
const ID = "a1";
const filled: RunResult = { outcome: "filled", questions: [], challenge: false, cvAttached: true, note: null, screenshot: "shot" };
const sent: RunResult = { ...filled, outcome: "sent" };
const later = (ms: number) => new Date(Date.now() + ms);
let server: Server;
let base = "";
let app = "";
let tasks: StartTask[] = [];
const start = async (task: StartTask) => void tasks.push(task);
const never = vi.fn<Driver>(async () => { throw new Error("must not be used"); });

const post = (path: string, body: object) =>
  fetch(`${base}/api/browser/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const last = () => ({ job: tasks.at(-1)!.job, token: tasks.at(-1)!.token });
const go = (submit: boolean, now = new Date()) => runCloudApply(USER, app, submit, now, never, start);
const status = async (now = new Date()) => (await getCloudRecord(USER, app, now))?.status;
/** Our browser takes the job and reports. */
const works = async (result: RunResult) => {
  expect((await post("claim", last())).status).toBe(200);
  expect((await post("result", { ...last(), result })).status).toBe(200);
};

beforeAll(async () => {
  const site = express().use(express.json({ limit: "1mb" }));
  registerBrowserRuns(site);
  await new Promise<void>(resolve => (server = site.listen(0, "127.0.0.1", () => resolve())));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.close();
});

beforeEach(async () => {
  resetStoreForTests();
  vi.stubEnv("CLOUDBROWSER_API_KEY", "");
  never.mockClear();
  tasks = [];
  await db.syncUser({ id: USER, email: "asha@example.com", name: "Asha", loginMethod: "password" } as Parameters<typeof db.syncUser>[0]);
  await db.createResume({
    id: "cv1", userId: USER, title: "CV", templateId: "classic-ats-blue", jobDescriptionId: null,
    content: JSON.stringify({ sections: [
      { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha Nair", email: "asha@asha.dev", phone: "9000000000", location: "Kochi", links: [] } } },
      { id: "s", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Web", skills: ["React"] }] } },
    ] }),
  });
  await getStore().set("jobs", ID, { id: ID, title: "React Developer", company: "Acme", location: "Kochi", applyUrl: "https://jobs.lever.co/acme/1", description: "React", status: "open" });
  app = await createApplication(USER, { resumeId: "cv1", jobId: ID });
  await consent(USER);
  await saveCloudSettings({ who: "everyone", provider: "own", monthlyHours: 225 });
});

describe("our own browser", () => {
  it("fills, is looked over, then sends, in the background", async () => {
    expect((await go(false))?.status).toBe("filling");
    await expect(go(false)).rejects.toThrow("being filled");
    await works(filled);
    expect(await status()).toBe("review");
    expect((await go(true))?.status).toBe("sending");
    await works(sent);
    expect(await status()).toBe("sent");
    expect((await getApplication(USER, app)).status).toBe("applied");
    expect(await monthUsage()).toMatchObject({ runs: 2, sent: 1, seconds: 0, open: [] });
  });

  it("gives a job once, only to its pass, and then forgets the CV", async () => {
    await go(false);
    expect((await post("claim", { ...last(), token: "x".repeat(43) })).status).toBe(404);
    const both = await Promise.all([post("claim", last()), post("claim", last())]);
    expect(both.map(r => r.status).sort()).toEqual([200, 404]);
    const given = await both.find(r => r.ok)!.json();
    expect(Buffer.from(given.cv, "base64").subarray(0, 4).toString()).toBe("%PDF");
    expect(given).toMatchObject({ url: "https://jobs.lever.co/acme/1/apply", submit: false });
    const kept = JSON.stringify(await getStore().get("cloudJobs", app));
    expect(kept).not.toContain("asha@asha.dev");
    expect(kept).not.toContain(last().token);
  });

  it("says what it is doing, only to its owner and only while it runs", async () => {
    await go(false);
    expect(await liveForm(USER, app)).toMatchObject({ status: "filling", live: { submit: false, progress: null } });
    // Before the job is taken, and with the wrong pass, a step says nothing.
    await post("step", { ...last(), step: "cv" });
    await post("claim", last());
    await post("step", { ...last(), token: "x".repeat(43), step: "send" });
    expect((await liveForm(USER, app))?.live?.progress).toBeNull();
    expect((await post("step", { ...last(), step: "dance" })).status).toBe(400);

    await post("step", { ...last(), step: "answers", done: 6, total: 9 });
    expect((await liveForm(USER, app))?.live?.progress).toEqual({ step: "answers", done: 6, total: 9 });
    expect(await listForms(USER)).toMatchObject([{ applicationId: app, company: "Acme", live: { progress: { step: "answers" } } }]);
    expect(await liveForm("someone-else", app)).toBeNull();
    expect(await listForms("someone-else")).toEqual([]);

    await post("result", { ...last(), result: filled });
    await post("step", { ...last(), step: "send" });
    expect(await liveForm(USER, app)).toMatchObject({ status: "review", live: null });
  });

  it("keeps a question that wants a day", async () => {
    await go(false);
    await post("claim", last());
    const questions = [{ label: "When can you start?", type: "date", options: [] }];
    expect((await post("result", { ...last(), result: { ...filled, questions } })).status).toBe(200);
    expect((await getCloudRecord(USER, app))?.questions).toEqual(questions);
  });

  it("says why a page that never came failed, and that nothing was sent", async () => {
    await go(false);
    await post("claim", last());
    await post("result", { ...last(), failed: "run", why: "page" });
    expect((await liveForm(USER, app))?.note).toBe("The company's page didn't open. Nothing was sent. Try again later.");
  });

  it("counts a report once", async () => {
    await go(false);
    await works(filled);
    await go(true);
    await works(sent);
    const before = await monthUsage();
    expect((await post("result", { ...last(), result: { ...sent, outcome: "unconfirmed" } })).status).toBe(200);
    expect(await status()).toBe("sent");
    expect(await monthUsage()).toEqual(before);
  });

  it("refuses a report with the wrong pass or shape, or before the job was taken", async () => {
    await go(false);
    await post("result", { ...last(), result: sent });
    expect(await status()).toBe("filling");
    await post("claim", last());
    await post("result", { ...last(), token: "x".repeat(43), result: sent });
    expect((await post("result", { ...last(), result: { ...sent, screenshot: "<script>" } })).status).toBe(400);
    expect(await status()).toBe("filling");
  });

  it("can be tried again when it was never taken, and can't be taken late", async () => {
    await go(false);
    await works(filled);
    await go(true);
    expect(await status(later(99_000))).toBe("sending");
    expect(await status(later(101_000))).toBe("review");
    const { giveJob } = await import("./cloudApply/service");
    expect(await giveJob(last().job, last().token, later(101_000))).toBeNull();
  });

  it("never sends again when the answer was lost after it was taken", async () => {
    await go(false);
    await works(filled);
    await go(true);
    await post("claim", last());
    expect(await status(later(301_000))).toBe("unconfirmed");
    await expect(go(true, later(301_000))).rejects.toThrow("may already have gone");
    await expect(go(false, later(301_000))).rejects.toThrow("may already have gone");
  });

  it("says so when the run failed, and sends nothing", async () => {
    await go(false);
    await post("claim", last());
    await post("result", { ...last(), failed: "run" });
    expect(await getCloudRecord(USER, app)).toMatchObject({ status: "failed", note: expect.stringContaining("Nothing was sent") });
    expect((await go(false))?.status).toBe("filling");
  });

  it("drops the report of a form whose CV changed meanwhile", async () => {
    await go(false);
    await post("claim", last());
    await forgetFilledForm(app);
    await post("result", { ...last(), result: filled });
    expect(await getCloudRecord(USER, app)).toBeNull();
  });

  it("uses CloudBrowser when ours can't open, but not after a run failed", async () => {
    vi.stubEnv("CLOUDBROWSER_API_KEY", "test-key");
    const backup = vi.fn<Driver>(async () => filled);
    await go(false);
    await post("claim", last());
    await takeReport(last().job, last().token, { failed: "open" }, new Date(), backup);
    expect(backup).toHaveBeenCalledOnce();
    expect(await status()).toBe("review");
    await go(true);
    await post("claim", last());
    await takeReport(last().job, last().token, { failed: "run" }, new Date(), backup);
    expect(backup).toHaveBeenCalledOnce();
    expect(await status()).toBe("review");
    expect((await monthUsage()).open).toEqual([]);
  });

  it("uses CloudBrowser when the queue is down, and says so when there is no key", async () => {
    const down = async () => { throw new Error("queue down"); };
    await expect(runCloudApply(USER, app, false, new Date(), never, down)).rejects.toThrow("Nothing was sent");
    vi.stubEnv("CLOUDBROWSER_API_KEY", "test-key");
    const backup = vi.fn<Driver>(async () => filled);
    expect((await runCloudApply(USER, app, false, new Date(), backup, down))?.status).toBe("review");
    // The queue got it after all: the pass no longer works, so it isn't done twice.
    const odd = async (task: StartTask) => { tasks.push(task); throw new Error("no answer"); };
    await runCloudApply(USER, app, true, new Date(), vi.fn<Driver>(async () => sent), odd);
    expect((await post("claim", last())).status).toBe(404);
    expect(await status()).toBe("sent");
  });

  it("keeps to its hours, then uses CloudBrowser if it has a key", async () => {
    await saveCloudSettings({ ownMonthlyHours: 0 });
    await expect(go(false)).rejects.toThrow("full");
    vi.stubEnv("CLOUDBROWSER_API_KEY", "test-key");
    const other = vi.fn<Driver>(async () => filled);
    await runCloudApply(USER, app, false, new Date(), other, start);
    expect(other).toHaveBeenCalledOnce();
    expect(tasks).toEqual([]);
  });

  it("starts for admins only, and never uses CloudBrowser", async () => {
    await getStore().delete("config", "cloudApply");
    vi.stubEnv("CLOUDBROWSER_API_KEY", "test-key");
    expect((await cloudState(USER)).available).toBe(false);
    await expect(go(false)).rejects.toThrow("off right now");
    expect(tasks).toEqual([]);

    await db.setUserRole(USER, "admin");
    expect(await cloudState(USER)).toMatchObject({ available: true, own: true, backup: false });
    const down = async () => { throw new Error("queue is down"); };
    await expect(runCloudApply(USER, app, false, new Date(), never, down)).rejects.toThrow("Nothing was sent");
    expect(never).not.toHaveBeenCalled();
    expect((await go(false))?.status).toBe("filling");
  });

  it("counts the time of a run that never reported", async () => {
    await go(false);
    await post("claim", last());
    await go(false, later(401_000));
    expect((await monthUsage()).ownSeconds).toBe(300);
  });
});
