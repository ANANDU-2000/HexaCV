import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DETAIL_FIELDS, formUrl } from "@shared/cloudApply";
import { createApplication, getApplication } from "./applications/store";
import { getPass, setPass } from "./billing/plans";
import type { Driver, RunResult } from "./cloudApply/browser";
import { getUsage } from "./credits";
import { changePerson, getPerson } from "./cloudApply/people";
import { allowance, consent, getCloudRecord, monthUsage, runCloudApply, saveAnswers, saveCloudSettings, saveDetails } from "./cloudApply/service";
import { getDetails } from "./applications/mainCv";
import { getProfile } from "./jobs/profile";
import * as db from "./db";
import { getStore, resetStoreForTests } from "./store";

beforeAll(() => vi.stubEnv("CLOUDBROWSER_API_KEY", "test-key"));
afterAll(() => vi.unstubAllEnvs());

const USER = "asha";
const NOW = new Date("2027-01-04T04:30:00.000Z");
const answer = (over: Partial<RunResult> = {}): RunResult => ({
  outcome: "filled",
  questions: [],
  challenge: false,
  cvAttached: true,
  note: null,
  screenshot: "shot",
  ...over,
});
const fills = answer();
const sends = answer({ outcome: "sent" });
const driver = (result: RunResult = fills) => vi.fn<Driver>(async () => result);

async function job(id: string, applyUrl = `https://jobs.lever.co/acme/${id}`) {
  await getStore().set("jobs", id, { id, title: "React Developer", company: "Acme", location: "Kochi", applyUrl, description: "React", status: "open" });
  return createApplication(USER, { resumeId: "cv1", jobId: id });
}

/** Fill, look, send: what a person does. */
async function apply(applicationId: string, result = sends) {
  await runCloudApply(USER, applicationId, false, NOW, driver());
  return runCloudApply(USER, applicationId, true, NOW, driver(result));
}

beforeEach(async () => {
  resetStoreForTests();
  await db.syncUser({ id: USER, email: "asha@example.com", name: "Asha", loginMethod: "password" } as Parameters<typeof db.syncUser>[0]);
  await db.createResume({
    id: "cv1",
    userId: USER,
    title: "CV",
    templateId: "classic-ats-blue",
    content: JSON.stringify({
      sections: [
        { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha Nair", email: "asha@asha.dev", phone: "9000000000", location: "Kochi", links: [{ label: "in", url: "https://linkedin.com/in/asha" }] } } },
        { id: "s", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Web", skills: ["React"] }] } },
      ],
    }),
    jobDescriptionId: null,
  });
  await consent(USER, NOW);
  await saveCloudSettings({ who: "everyone", provider: "cloudbrowser", monthlyHours: 225 });
});

describe("cloud apply", () => {
  it("works only on the three form sites", () => {
    expect(formUrl("https://jobs.lever.co/acme/1")).toBe("https://jobs.lever.co/acme/1/apply");
    expect(formUrl("https://jobs.ashbyhq.com/acme/1/")).toBe("https://jobs.ashbyhq.com/acme/1/application");
    expect(formUrl("https://job-boards.greenhouse.io/acme/jobs/1")).toBe("https://job-boards.greenhouse.io/acme/jobs/1");
    for (const url of ["https://www.linkedin.com/jobs/view/1", "https://in.indeed.com/viewjob?jk=1", "https://jobs.lever.co.evil.com/a", "http://jobs.lever.co/a/1", "https://user@jobs.lever.co/a/1", "not a link", null]) {
      expect(formUrl(url)).toBeNull();
    }
  });

  it("needs the person's yes, and a look at the filled form before sending", async () => {
    const id = await job("1");
    await getStore().delete("cloudPeople", USER);
    await expect(runCloudApply(USER, id, false, NOW, driver())).rejects.toThrow("Agree");
    await consent(USER, NOW);
    const drive = driver(sends);
    await expect(runCloudApply(USER, id, true, NOW, drive)).rejects.toThrow("look it over");
    expect(drive).not.toHaveBeenCalled();
  });

  it("fills without submitting, with the CV and saved answers", async () => {
    const id = await job("1");
    await saveAnswers(USER, [{ label: "Notice period", value: "30 days" }], NOW);
    const drive = driver();
    const record = await runCloudApply(USER, id, false, NOW, drive);
    expect(record).toMatchObject({ status: "review", screenshot: "shot" });
    const [input] = drive.mock.calls[0];
    expect(input).toMatchObject({ submit: false, url: "https://jobs.lever.co/acme/1/apply", answers: [{ label: "Notice period", value: "30 days" }] });
    expect(input.profile).toMatchObject({ fullName: "Asha Nair", linkedin: "https://linkedin.com/in/asha" });
    expect(input.cv.subarray(0, 4).toString()).toBe("%PDF");
    expect((await monthUsage(NOW)).runs).toBe(1);
  });

  it("fills every form from the details set up once", async () => {
    await saveDetails(USER, { phone: "9111111111", experience: "0", currentCtc: "0", noticePeriod: "Immediately", gender: "x" }, NOW);
    const drive = driver();
    await runCloudApply(USER, await job("1"), false, NOW, drive);
    const [input] = drive.mock.calls[0];
    expect(input.profile).toMatchObject({ phone: "9111111111", yearsExperience: "0", noticePeriod: "Immediately" });
    // What they saved, and what the CV adds to it.
    expect(input.details?.map(d => d.value)).toEqual(expect.arrayContaining(["0", "9111111111", "Immediately", "Kochi", "India"]));
  });

  it("saves one answer at a time, over the CV, and keeps the profile's years the same", async () => {
    expect(await getDetails(USER)).toMatchObject({ phone: "9000000000", city: "Kochi" });
    await saveDetails(USER, { expectedCtc: "6 LPA" }, NOW);
    await saveDetails(USER, { city: "Pune", experience: "2" }, NOW);
    expect(await getDetails(USER)).toMatchObject({ phone: "9000000000", city: "Pune", expectedCtc: "6 LPA", experience: "2" });
    expect((await getProfile(USER)).yearsExperience).toBe(2);
    await saveDetails(USER, { city: "" }, NOW);
    expect(await getDetails(USER)).toMatchObject({ city: "Kochi", expectedCtc: "6 LPA" });
  });

  it("matches common questions and leaves the risky ones alone", () => {
    const hits = (label: string) => DETAIL_FIELDS.filter(f => f.match?.test(label.toLowerCase())).map(f => f.id);
    expect(hits("Current CTC")).toEqual(["currentCtc"]);
    expect(hits("Expected CTC (LPA)")).toEqual(["expectedCtc"]);
    expect(hits("Notice Period")).toEqual(["noticePeriod"]);
    expect(hits("What are your compensation expectations for this role?")).toEqual(["expectedCtc"]);
    expect(hits("Are you legally authorized to work in India?")).toEqual(["workIndia"]);
    expect(hits("Are you legally authorized to work in the United States?")).toEqual([]);
    expect(hits("Years of experience with Kubernetes")).toEqual([]);
    expect(hits("Gender")).toEqual([]);
    expect(hits("I agree to receive WhatsApp messages")).toEqual([]);
  });

  it("never sends a sample CV to an employer", async () => {
    const id = await job("1");
    const app = await getApplication(USER, id);
    const header = { name: "Demo Candidate", email: "demo.candidate@example.com", phone: "", location: "", links: [] };
    await getStore().set("applications", id, { ...app, sections: [{ id: "h", type: "header", order: 1, visible: true, content: { header } }] });
    const drive = driver();
    await expect(runCloudApply(USER, id, false, NOW, drive)).rejects.toThrow(/sample CV/);
    expect(drive).not.toHaveBeenCalled();
  });

  it("unlocks for a person the admin gives a pass, with no payment", async () => {
    await changePerson(USER, NOW, () => ({ freeUsed: 5 }));
    const id = await job("1");
    await expect(runCloudApply(USER, id, false, NOW, driver())).rejects.toMatchObject({ code: "PAYMENT_REQUIRED" });
    await setPass(USER, "pro");
    expect((await getUsage(USER)).remaining).toBeGreaterThan(0);
    expect((await runCloudApply(USER, id, false, new Date(), driver()))?.status).toBe("review");
  });

  it("marks it applied once the site confirms, and never sends it twice", async () => {
    const id = await job("1");
    expect(await apply(id)).toMatchObject({ status: "sent" });
    expect((await getApplication(USER, id)).status).toBe("applied");
    const drive = driver(sends);
    await expect(runCloudApply(USER, id, true, NOW, drive)).rejects.toThrow("already");
    expect(drive).not.toHaveBeenCalled();
  });

  it("does not try again when the site didn't confirm", async () => {
    const id = await job("1");
    expect(await apply(id, answer({ outcome: "unconfirmed", note: "Submit was pressed" }))).toMatchObject({ status: "unconfirmed" });
    expect((await getApplication(USER, id)).status).not.toBe("applied");
    await expect(runCloudApply(USER, id, false, NOW, driver())).rejects.toThrow("may already have gone");
  });

  it("can be tried again when the browser failed before Submit", async () => {
    const id = await job("1");
    await runCloudApply(USER, id, false, NOW, driver());
    await expect(runCloudApply(USER, id, true, NOW, async () => { throw new Error("lost"); })).rejects.toThrow("Nothing was sent");
    expect(await getCloudRecord(USER, id, NOW)).toMatchObject({ status: "review" });
    expect(await runCloudApply(USER, id, true, NOW, driver(sends))).toMatchObject({ status: "sent" });
  });

  it("hands over a form with a human check", async () => {
    const id = await job("1");
    const record = await runCloudApply(USER, id, false, NOW, driver(answer({ challenge: true, note: "Check" })));
    expect(record).toMatchObject({ status: "handover" });
    expect((await monthUsage(NOW)).handover).toBe(1);
  });

  it("keeps a free one when the company still waits for its code", async () => {
    await apply(await job("1"), answer({ outcome: "unconfirmed", stop: "code" }));
    expect((await getPerson(USER, NOW)).freeUsed).toBe(0);
    await apply(await job("2"), answer({ outcome: "unconfirmed", stop: "unsure" }));
    expect((await getPerson(USER, NOW)).freeUsed).toBe(1);
  });

  it("gives five free, then asks for a pass", async () => {
    for (const n of ["1", "2", "3", "5", "6"]) await apply(await job(n));
    const drive = driver();
    await expect(runCloudApply(USER, await job("4"), false, NOW, drive)).rejects.toMatchObject({ code: "PAYMENT_REQUIRED" });
    expect(drive).not.toHaveBeenCalled();
  });

  it("sends ten forms a day, whatever the pass, and counts emails and Fast Apply in the day", async () => {
    await setPass(USER, "proPlus");
    const now = new Date();
    await changePerson(USER, now, () => ({ sentToday: 9 }));
    expect((await allowance(USER, now)).left).toBe(1);
    await changePerson(USER, now, () => ({ sentToday: 10 }));
    expect(await allowance(USER, now)).toMatchObject({ left: 0, reason: expect.stringContaining("10 forms a day") });
    await changePerson(USER, now, () => ({ sentToday: 2, fastToday: 48 }));
    expect(await allowance(USER, now)).toMatchObject({ left: 0, reason: expect.stringContaining("today's limit") });
    // A new day starts from nothing.
    expect((await allowance(USER, new Date(now.getTime() + 86_400_000))).left).toBe(10);
  });

  it("uses one send of a pass only when confirmed", async () => {
    await setPass(USER, "starter");
    await apply(await job("1"), answer({ outcome: "unconfirmed" }));
    expect((await getPass(USER))?.sent ?? 0).toBe(0);
    await apply(await job("2"));
    expect((await getPass(USER))?.sent).toBe(1);
  });

  it("stops at the shared limit and when switched off", async () => {
    const id = await job("1");
    await saveCloudSettings({ dailyRuns: 0 });
    await expect(runCloudApply(USER, id, false, NOW, driver())).rejects.toThrow("full");
    await saveCloudSettings({ dailyRuns: 10, enabled: false });
    await expect(runCloudApply(USER, id, false, NOW, driver())).rejects.toThrow("off");
  });
});
