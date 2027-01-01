import { beforeEach, describe, expect, it } from "vitest";
import { applyChanges, keptLines, resumeSections, toggleLine, type ResumeChange } from "@shared/applications";
import type { QueueItem, QueueStatus } from "@shared/automation";
import type { TrpcContext } from "./_core/context";
import { cvChanged, getApplication, patchApplication } from "./applications/store";
import { getRule, patchRule } from "./automation/access";
import { addItem, getItem, reusable } from "./automation/queue";
import * as db from "./db";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

const USER = "asha";
const as = (id: string) =>
  appRouter.createCaller({ user: { id, role: "user", name: id, email: `${id}@gmail.com` }, req: {}, res: {} } as unknown as TrpcContext);
const me = as(USER);

const cv = (name: string, skills: string[], email = "asha@gmail.com") =>
  JSON.stringify({
    sections: [
      { id: "h", type: "header", order: 1, visible: true, content: { header: { name, email, phone: "", location: "Kochi", links: [] } } },
      { id: "s", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Web", skills }] } },
    ],
  });

async function addCv(id: string, content: string, daysAgo: number, more: Partial<db.ResumeRecord> = {}) {
  await db.createResume({ id, userId: USER, title: id, templateId: "classic-ats-blue", content, jobDescriptionId: null });
  const at = new Date(Date.now() - daysAgo * 86_400_000);
  await getStore().set("resumes", id, { ...(await db.getResume(id)), createdAt: at, updatedAt: at, ...more });
}

let n = 0;
const job = () => ({ title: `Developer ${++n}`, company: `Acme ${n}`, location: "Kochi", applyUrl: "", description: "We need React. ".repeat(10) });
const apply = async (resumeId = "old") => (await me.applications.create({ resumeId, job: job() })).id;

async function queue(applicationId: string, status: QueueStatus, more: Partial<QueueItem> = {}) {
  const id = `item-${applicationId}-${status}`;
  const now = new Date().toISOString();
  await addItem({
    id, userId: USER, jobId: null, postId: null, applicationId, title: "Developer", company: "Acme", to: "jobs@acme.in", test: false, status,
    scheduledAt: now, claimedAt: null, sentAt: status === "sent" ? now : null, attempts: 0, messageId: null, error: null, createdAt: now, updatedAt: now, ...more,
  });
  return id;
}

beforeEach(async () => {
  resetStoreForTests();
  await addCv("old", cv("Asha", ["React"]), 50);
  await addCv("new", cv("Asha", ["React", "Node"]), 2);
  await patchRule(USER, { resumeId: "old" });
});

describe("using a new CV", () => {
  it("offers the newer CV once, and stays quiet after a no", async () => {
    expect((await me.cv.state()).offer?.id).toBe("new");
    await me.cv.keep();
    expect((await me.cv.state()).offer).toBeNull();
    expect((await getRule(USER)).resumeId).toBe("old");
  });

  it("never offers a version made for one job", async () => {
    await addCv("new", cv("Asha", ["React", "Node"]), 2, { tailored: true });
    expect((await me.cv.state()).offer).toBeNull();
  });

  it("keeps offering a real CV while the sample is in use, whenever it was added", async () => {
    await addCv("demo", cv("Demo Candidate", ["React"], "demo@example.com"), 1);
    await patchRule(USER, { resumeId: "demo", cvAskedAt: new Date().toISOString() });
    const state = await me.cv.state();
    expect(state.current?.sample).toBe(true);
    expect(state.offer?.id).toBe("new");
  });

  it("remakes unsent applications and keeps the person's own words", async () => {
    const id = await apply();
    await patchApplication(USER, id, () => ({ draftedAt: "2027-01-01T00:00:00.000Z", coverLetter: "Written by AI", email: { subject: "S", body: "B", source: "ai" } }));
    const mine = await apply();
    await me.applications.save({ id: mine, coverLetter: "My own letter" });
    await patchApplication(USER, mine, () => ({ email: { subject: "Mine", body: "Mine", source: "ai", edited: true } }));

    expect(await me.cv.use({ resumeId: "new" })).toMatchObject({ remade: 2, stopped: 0 });
    expect(await getApplication(USER, id)).toMatchObject({ resumeId: "new", draftedAt: null, coverLetter: "", email: null });
    expect(await getApplication(USER, mine)).toMatchObject({ resumeId: "new", coverLetter: "My own letter", email: { subject: "Mine" } });
    expect((await me.cv.state())).toMatchObject({ outdated: 0, offer: null, current: { id: "new" } });
  });

  it("never changes one that went, may have gone, or is going", async () => {
    const applied = await apply();
    await patchApplication(USER, applied, () => ({ status: "applied" }));
    const ids = [applied];
    for (const status of ["sent", "check", "sending"] as const) {
      const id = await apply();
      await queue(id, status);
      ids.push(id);
    }
    const form = await apply();
    await getStore().set("cloudApplications", form, { id: form, userId: USER, status: "unconfirmed", updatedAt: new Date().toISOString() });
    ids.push(form);

    expect(await me.cv.use({ resumeId: "new" })).toMatchObject({ remade: 0 });
    for (const id of ids) {
      expect((await getApplication(USER, id)).resumeId).toBe("old");
      await expect(me.applications.changeCv({ id, resumeId: "new" })).rejects.toThrow("already went");
    }
  });

  it("stops what is waiting, so nothing leaves with the old CV", async () => {
    const auto = await apply();
    const autoItem = await queue(auto, "scheduled");
    const timed = await apply();
    const timedItem = await queue(timed, "scheduled", { manual: true });
    const form = await apply();
    await getStore().set("cloudApplications", form, { id: form, userId: USER, status: "review", updatedAt: new Date().toISOString() });

    expect(await me.cv.use({ resumeId: "new" })).toMatchObject({ remade: 3, stopped: 1 });
    for (const id of [autoItem, timedItem]) {
      const item = (await getItem(id))!;
      expect(item.status).toBe("cancelled");
      expect(reusable(item)).toBe(true);
    }
    // A form filled with the old CV has to be filled and looked at again.
    expect(await getStore().get("cloudApplications", form)).toBeFalsy();
  });

  it("notices when the CV in use was edited", async () => {
    const id = await apply();
    await me.resume.update({ id: "old", content: cv("Asha", ["React", "SQL"]) });
    expect(await me.cv.state()).toMatchObject({ outdated: 1, remind: true });
    await me.cv.use({ resumeId: "old" });
    expect(await cvChanged(await getApplication(USER, id), "old")).toBe(false);
  });

  it("refuses another person's CV, an empty one and a deleted one", async () => {
    await expect(as("ben").cv.use({ resumeId: "new" })).rejects.toThrow("wasn't found");
    await addCv("empty", JSON.stringify({ sections: [] }), 1);
    await expect(me.cv.use({ resumeId: "empty" })).rejects.toThrow("empty");
    await me.resume.delete({ id: "new" });
    await expect(me.cv.use({ resumeId: "new" })).rejects.toThrow("wasn't found");
    expect((await getRule(USER)).resumeId).toBe("old");
  });
});

describe("a CV picked for one job", () => {
  it("stays when the main CV changes, until that CV is deleted", async () => {
    await addCv("special", cv("Asha", ["React", "Design"]), 60);
    const id = await apply();
    await me.applications.changeCv({ id, resumeId: "special" });
    expect(await getApplication(USER, id)).toMatchObject({ resumeId: "special", ownCv: true });
    expect(await me.cv.use({ resumeId: "new" })).toMatchObject({ remade: 0 });
    await me.resume.delete({ id: "special" });
    expect(await me.cv.use({ resumeId: "new" })).toMatchObject({ remade: 1 });
    expect((await getApplication(USER, id)).resumeId).toBe("new");
  });

  it("is refused for someone else's application", async () => {
    const id = await apply();
    await expect(as("ben").applications.changeCv({ id, resumeId: "new" })).rejects.toThrow();
  });
});

describe("anything new?", () => {
  it("asks after a month, or a week when they chose that", async () => {
    await me.cv.use({ resumeId: "new" });
    expect((await me.cv.state()).askNews).toBe(false);
    await addCv("new", cv("Asha", ["React", "Node"]), 10);
    expect((await me.cv.state()).askNews).toBe(false);
    await me.cv.newsWeekly({ weekly: true });
    expect((await me.cv.state()).askNews).toBe(true);
    await me.cv.news({});
    expect((await me.cv.state()).askNews).toBe(false);
    await me.cv.newsWeekly({ weekly: false });
    await patchRule(USER, { newsAt: null });
    await addCv("new", cv("Asha", ["React", "Node"]), 31);
    expect((await me.cv.state()).askNews).toBe(true);
  });

  it("adds only what was typed, once, and keeps the version before", async () => {
    expect(await me.cv.news({ skills: ["react", "Docker", "docker"] })).toEqual({ added: 1 });
    expect(await me.cv.news({ course: { name: "AWS Basics", issuer: "Amazon", date: "2026" } })).toEqual({ added: 1 });
    expect(await me.cv.news({ course: { name: "aws basics", issuer: "amazon", date: "" } })).toEqual({ added: 0 });
    const sections = resumeSections((await db.getResume("old"))!.content);
    expect(sections.find(s => s.type === "skills")!.content.skills).toEqual([{ category: "Web", skills: ["React", "Docker"] }]);
    expect(sections.find(s => s.type === "certifications")!.content.certifications).toMatchObject([{ name: "AWS Basics", issuer: "Amazon", date: "2026" }]);
    expect((await me.profile.get()).skills).toContain("Docker");
    expect((await me.resume.getHistory({ resumeId: "old" })).some(v => v.content === cv("Asha", ["React"]))).toBe(true);
  });

  it("never touches the sample CV", async () => {
    await addCv("demo", cv("Demo Candidate", ["React"], "demo@example.com"), 1);
    await patchRule(USER, { resumeId: "demo" });
    await expect(me.cv.news({ skills: ["Docker"] })).rejects.toThrow("sample");
  });
});

describe("undoing one reworded line", () => {
  const change: ResumeChange = { id: "experience:1", kind: "experience", itemId: "1", label: "Job", before: ["a", "b", "same"], after: ["A", "B", "same"], accepted: true };
  const sections = [{ id: "e", type: "experience" as const, order: 1, visible: true, content: { experiences: [{ id: "1", company: "X", role: "Y", startDate: "", current: true, description: change.before }] } }];

  it("puts back only that line, and turns the change off with the last one", () => {
    const one = toggleLine(change, 0);
    expect(keptLines(one)).toEqual(["a", "B", "same"]);
    expect(applyChanges(sections, [one], [])[0].content.experiences![0].description).toEqual(["a", "B", "same"]);
    const both = toggleLine(one, 1);
    expect(both.accepted).toBe(false);
    expect(keptLines(toggleLine(both, 1))).toEqual(["a", "B", "same"]);
    expect(toggleLine(one, 0)).toEqual(change);
  });

  it("works on an improved CV and leaves other edits alone", async () => {
    await addCv("copy", JSON.stringify({ sections: [...applyChanges(sections, [change], [])] }), 1);
    await getStore().set("cvWritings", "w1", { id: "w1", userId: USER, sourceResumeId: "old", resumeId: "copy", sourceHash: "", original: sections, changes: [change], questions: [], reviewed: true, createdAt: "2027-01-01" });
    const lines = async () => resumeSections((await db.getResume("copy"))!.content)[0].content.experiences![0].description;
    await me.cv.choose({ writingId: "w1", changeId: change.id, accepted: false, line: 1 });
    expect(await lines()).toEqual(["A", "b", "same"]);
    await me.cv.choose({ writingId: "w1", changeId: change.id, accepted: false });
    expect(await lines()).toEqual(["a", "b", "same"]);
    await me.cv.choose({ writingId: "w1", changeId: change.id, accepted: true, line: 0 });
    expect(await lines()).toEqual(["A", "b", "same"]);
    await expect(as("ben").cv.choose({ writingId: "w1", changeId: change.id, accepted: true, line: 0 })).rejects.toThrow();
  });
});
