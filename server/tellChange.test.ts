import { beforeEach, describe, expect, it } from "vitest";
import { mergeContent, resumeSections } from "@shared/applications";
import type { QueueItem } from "@shared/automation";
import type { TrpcContext } from "./_core/context";
import { getApplication, patchApplication } from "./applications/store";
import { getRule, patchRule } from "./automation/access";
import { addItem, getItem } from "./automation/queue";
import { localParts } from "./automation/time";
import * as db from "./db";
import { getProfile, saveProfile } from "./jobs/profile";
import { appRouter } from "./routers";
import { resetStoreForTests } from "./store";
import { makeChange } from "./tell";

const USER = "asha";
const me = appRouter.createCaller({ user: { id: USER, role: "user", name: USER, email: "asha@gmail.com" }, req: {}, res: {} } as unknown as TrpcContext);
/** Monday 4 January 2027, 10 in the morning in India. */
const NOW = new Date("2027-01-04T04:30:00Z");

const CV = JSON.stringify({
  sections: [
    { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha", email: "asha@gmail.com", phone: "", location: "Kochi", links: [] } } },
    { id: "x", type: "experience", order: 2, visible: true, content: { experiences: [{ id: "e1", company: "Acme", role: "Intern", startDate: "2025-06", current: true, description: ["Built pages"] }] } },
    { id: "s", type: "skills", order: 3, visible: true, content: { skills: [{ category: "Web", skills: ["HTML"] }] } },
  ],
});
const cvNow = async () => mergeContent(resumeSections((await db.getResume("cv"))!.content));
const apply = async (description = "We need React. ".repeat(10)) => (await me.applications.create({ resumeId: "cv", job: { title: "Developer", company: `Firm ${Math.random()}`, location: "Kochi", applyUrl: "", description } })).id;
async function queue(id: string, applicationId: string, more: Partial<QueueItem> = {}) {
  const at = NOW.toISOString();
  await addItem({ id, userId: USER, jobId: null, postId: null, applicationId, title: "Developer", company: "Acme", to: "jobs@acme.in", test: false, status: "scheduled", scheduledAt: "2027-01-04T09:00:00.000Z", claimedAt: null, sentAt: null, attempts: 0, messageId: null, error: null, createdAt: at, updatedAt: at, ...more });
}

beforeEach(async () => {
  resetStoreForTests();
  await db.createResume({ id: "cv", userId: USER, title: "cv", templateId: "classic-ats-blue", content: CV, jobDescriptionId: null });
  await patchRule(USER, { resumeId: "cv", status: "active", consentAt: NOW.toISOString(), safeMode: false });
  const { updatedAt: _, ...profile } = await getProfile(USER);
  await saveProfile(USER, { ...profile, cities: ["Bengaluru"], states: ["Kerala"], targetRoles: ["Web Developer"] });
});

describe("a change said to Hexa", () => {
  it("puts a skill on the CV, the profile and what hasn't gone, never on what has", async () => {
    const [waiting, gone] = [await apply(), await apply()];
    await patchApplication(USER, gone, () => ({ status: "applied" }));
    const before = (await getApplication(USER, gone)).sections;
    expect(await makeChange(USER, { kind: "skills", skills: ["React"] }, NOW)).toContain("1 waiting application updated");
    expect((await cvNow()).skills?.flatMap(g => g.skills)).toEqual(["HTML", "React"]);
    expect((await getProfile(USER)).skills).toContain("React");
    expect(mergeContent((await getApplication(USER, waiting)).sections).skills?.flatMap(g => g.skills)).toContain("React");
    expect((await getApplication(USER, gone)).sections).toEqual(before);
    expect(await db.getResumeHistory("cv", USER)).toHaveLength(2);
  });

  it("replaces places with only, adds with also", async () => {
    await makeChange(USER, { kind: "places", cities: ["Kochi"], states: [], add: true }, NOW);
    expect(await getProfile(USER)).toMatchObject({ cities: ["Bengaluru", "Kochi"], states: ["Kerala"] });
    await makeChange(USER, { kind: "places", cities: ["Kochi"], states: [], add: false }, NOW);
    expect(await getProfile(USER)).toMatchObject({ cities: ["Kochi"], states: [], relocate: false });
    await expect(makeChange(USER, { kind: "places", cities: [], states: [], add: false }, NOW)).rejects.toThrow("Say which city.");
  });

  it("sends nothing more today and starts again by itself", async () => {
    await queue("auto", await apply());
    await queue("mine", await apply(), { manual: true, scheduledAt: "2027-01-04T08:00:00.000Z" });
    await queue("later", await apply(), { manual: true, scheduledAt: "2027-01-06T08:00:00.000Z" });
    await makeChange(USER, { kind: "quiet" }, NOW);
    const rule = await getRule(USER);
    expect(rule).toMatchObject({ status: "active", quietDay: "2027-01-04" });
    for (const id of ["auto", "mine"]) expect(localParts(new Date((await getItem(id))!.scheduledAt), rule.timezone).day).toBe("2027-01-05");
    expect((await getItem("later"))!.scheduledAt).toBe("2027-01-06T08:00:00.000Z");
  });

  it("corrects notice where a waiting email states it, and leaves a sent one", async () => {
    await me.cloudApply.details({ details: { noticePeriod: "60 days" } });
    const post = "Please mention your notice period when you apply. ".repeat(4);
    const [waiting, gone] = [await apply(post), await apply(post)];
    for (const id of [waiting, gone]) await patchApplication(USER, id, () => ({ email: { subject: "S", body: "Hello. My notice period is 60 days. Thanks.", source: "ai" } }));
    await patchApplication(USER, gone, () => ({ status: "applied" }));
    expect(await makeChange(USER, { kind: "detail", id: "noticePeriod", value: "30 days" }, NOW)).toContain("1 waiting email");
    expect((await getApplication(USER, waiting)).email?.body).toBe("Hello. My notice period is 30 days. Thanks.");
    expect((await getApplication(USER, gone)).email?.body).toContain("60 days");
    expect((await me.tell.now()).details.noticePeriod).toBe("30 days");
  });

  it("adds a new job, closes the old one only when told, and not twice", async () => {
    const job = { kind: "job", company: "ABC", role: "Developer", start: "2027-01", left: false } as const;
    expect((await me.tell.now()).jobNow).toBe("Acme");
    await makeChange(USER, job, NOW);
    expect((await cvNow()).experiences).toMatchObject([{ company: "ABC", role: "Developer", startDate: "2027-01", current: true, description: [] }, { company: "Acme", current: true }]);
    expect(await makeChange(USER, job, NOW)).toContain("already");
    await expect(makeChange(USER, { ...job, company: "XYZ", start: "2027-05" }, NOW)).rejects.toThrow("hasn't come yet");
  });

  it("closes the job they left", async () => {
    await makeChange(USER, { kind: "job", company: "ABC", role: "Developer", start: "2027-01", left: true }, NOW);
    expect((await cvNow()).experiences?.[1]).toMatchObject({ company: "Acme", current: false, endDate: "2027-01" });
  });

  it("stops automatic emails to a company they refuse, not the ones they timed", async () => {
    await queue("auto", await apply());
    await queue("mine", await apply(), { manual: true });
    await makeChange(USER, { kind: "avoid", company: "ACME" }, NOW);
    expect((await getItem("auto"))!.status).toBe("cancelled");
    expect((await getItem("mine"))!.status).toBe("scheduled");
  });

  it("keeps to the number of job names a profile holds, and refuses what it can't read", async () => {
    await expect(makeChange(USER, { kind: "roles", add: true, roles: ["A1", "B1", "C1", "D1", "E1"] }, NOW)).rejects.toThrow("at most");
    expect((await getProfile(USER)).targetRoles).toEqual(["Web Developer"]);
    await expect(me.tell.change({ kind: "hours", startTime: "18:00", endTime: "09:00" })).rejects.toThrow("end after");
    await expect(me.tell.change({ kind: "detail", id: "pastCompanies" as never, value: "x" })).rejects.toThrow();
  });
});
