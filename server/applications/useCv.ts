/**
 * One CV in use. Choosing another moves every application that hasn't gone to
 * it; the ones that went, or may have, never change.
 */
import { randomUUID } from "crypto";
import { isSampleCv, mergeContent, resumeSections, type ApplicationStatus } from "@shared/applications";
import type { QueueItem } from "@shared/automation";
import type { ResumeSection } from "@shared/types";
import { getRule, patchRule } from "../automation/access";
import { listItems } from "../automation/queue";
import { cancelItem, CV_CHANGED } from "../automation/send";
import { forgetFilledForm, getCloudRecord } from "../cloudApply/service";
import { resumeHasRealContent } from "../contentValidation";
import * as db from "../db";
import { getProfile, saveProfile } from "../jobs/profile";
import { getStore } from "../store";
import { pickMain } from "./mainCv";
import { ApplicationError, cvFor, differs, getApplication, patchApplication, refreshFromCv, type ApplicationRecord } from "./store";

const DAY = 86_400_000;
const UNSENT: ApplicationStatus[] = ["draft", "ready"];

async function ownCv(userId: string, resumeId: string) {
  const resume = await db.getResume(resumeId);
  if (!resume || resume.userId !== userId || resume.deletedAt) throw new ApplicationError("NOT_FOUND", "That CV wasn't found.");
  if (!resumeHasRealContent(mergeContent(resumeSections(resume.content)))) {
    throw new ApplicationError("PRECONDITION_FAILED", "That CV is empty. Add to it first.");
  }
  return resume;
}

/** True once it has gone, is going, or may have gone. */
async function gone(app: ApplicationRecord, items: QueueItem[]): Promise<boolean> {
  if (!UNSENT.includes(app.status)) return true;
  const mine = items.filter(i => i.applicationId === app.id);
  if (mine.some(i => i.status === "sending" || (!i.test && !i.bouncedAt && ["sent", "check"].includes(i.status)))) return true;
  const form = await getCloudRecord(app.userId, app.id);
  return !!form && ["sent", "sending", "unconfirmed"].includes(form.status);
}

/** Swaps the CV under one application. False when its email left in the meantime. */
async function remake(app: ApplicationRecord, resumeId: string, items: QueueItem[]) {
  const waiting = items.filter(i => i.applicationId === app.id && ["confirm", "scheduled", "failed"].includes(i.status));
  for (const item of waiting) if (!(await cancelItem(item, CV_CHANGED))) return false;
  await refreshFromCv(app.userId, app.id, resumeId);
  await forgetFilledForm(app.id);
  return true;
}

const allOf = (userId: string) => getStore().list<ApplicationRecord>("applications", { where: [["userId", "==", userId]] });

/** Every application that hasn't gone and isn't going. */
export async function unsentOf(userId: string): Promise<ApplicationRecord[]> {
  const [apps, items] = await Promise.all([allOf(userId), listItems(userId)]);
  const went = await Promise.all(apps.map(app => gone(app, items)));
  return apps.filter((_, i) => !went[i]);
}

/** Moves every unsent application to this CV, except those given another by hand. */
export async function remakeUnsent(userId: string, resumeId: string) {
  const [resume, apps, items] = await Promise.all([ownCv(userId, resumeId), allOf(userId), listItems(userId)]);
  let remade = 0;
  /** Emails the person had timed themselves: they send those again. */
  let stopped = 0;
  for (const app of apps) {
    if ((await cvFor(app, resumeId)) !== resumeId || !differs(app, resume) || (await gone(app, items))) continue;
    if (!(await remake(app, resumeId, items))) continue;
    remade++;
    if (items.some(i => i.applicationId === app.id && i.manual && !i.test && i.status === "scheduled")) stopped++;
  }
  // Auto Apply writes its own again at the next check instead of waiting for its turn.
  if (remade && (await getRule(userId)).status === "active") await patchRule(userId, { lastPreparedAt: null });
  return { remade, stopped };
}

export async function useCv(userId: string, resumeId: string) {
  const resume = await ownCv(userId, resumeId);
  await patchRule(userId, { resumeId, cvAskedAt: new Date().toISOString() });
  return { title: resume.title, ...(await remakeUnsent(userId, resumeId)) };
}

/** Another CV for one job only. */
export async function changeCv(userId: string, applicationId: string, resumeId: string): Promise<ApplicationRecord> {
  const [app, resume, items, rule, resumes] = await Promise.all([
    getApplication(userId, applicationId),
    ownCv(userId, resumeId),
    listItems(userId),
    getRule(userId),
    db.listResumes(userId),
  ]);
  if (await gone(app, items)) throw new ApplicationError("PRECONDITION_FAILED", "This one already went, so its CV stays as it was.");
  if (differs(app, resume) && !(await remake(app, resumeId, items))) {
    throw new ApplicationError("PRECONDITION_FAILED", "It is being sent now, so its CV can't be changed.");
  }
  return patchApplication(userId, applicationId, () => ({
    resumeId,
    resumeTitle: resume.title,
    templateId: resume.templateId,
    ownCv: resumeId !== pickMain(rule.resumeId, resumes)?.id,
  }));
}

/** What to say about the person's CV, if anything. */
export async function cvState(userId: string, now = new Date()) {
  const [rule, resumes] = await Promise.all([getRule(userId), db.listResumes(userId)]);
  const current = pickMain(rule.resumeId, resumes);
  const weekly = !!rule.newsWeekly;
  if (!current) return { current: null, offer: null, outdated: 0, remind: false, askNews: false, weekly };

  const sample = isSampleCv(resumeSections(current.content));
  const askedAt = rule.cvAskedAt ? Date.parse(rule.cvAskedAt) : 0;
  // Something newer than the one in use that they haven't been asked about. A sample is always worth replacing.
  const offer = resumes
    .filter(r => r.id !== current.id && !r.tailored && !isSampleCv(resumeSections(r.content)))
    .filter(r => sample || r.createdAt.getTime() > Math.max(askedAt, current.createdAt.getTime()))
    .filter(r => resumeHasRealContent(mergeContent(resumeSections(r.content))))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

  let outdated = 0;
  if (!sample) {
    const [apps, items] = await Promise.all([allOf(userId), listItems(userId)]);
    for (const app of apps) {
      if (!UNSENT.includes(app.status) || (await cvFor(app, current.id)) !== current.id || !differs(app, current)) continue;
      if (!(await gone(app, items))) outdated++;
    }
  }
  const quietSince = Math.max(current.updatedAt.getTime(), rule.newsAt ? Date.parse(rule.newsAt) : 0);
  return {
    current: { id: current.id, title: current.title, updatedAt: current.updatedAt, sample },
    offer: offer ? { id: offer.id, title: offer.title } : null,
    outdated,
    /** Worth saying on Home: the CV changed since they last answered. */
    remind: outdated > 0 && current.updatedAt.getTime() > askedAt,
    askNews: !sample && now.getTime() - quietSince >= (weekly ? 7 : 30) * DAY,
    weekly,
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function withSection(sections: ResumeSection[], type: "skills" | "certifications" | "experience", change: (content: ResumeSection["content"]) => ResumeSection["content"]) {
  const at = sections.findIndex(s => s.type === type);
  if (at >= 0) return sections.map((s, i) => (i === at ? { ...s, visible: true, content: change(s.content) } : s));
  const order = Math.max(0, ...sections.map(s => s.order ?? 0)) + 1;
  return [...sections, { id: `${type}-${randomUUID().slice(0, 8)}`, type, order, visible: true, content: change({}) }];
}

/** Saves a changed CV. The one before it is kept as a version. */
export async function putSections(userId: string, cv: db.ResumeRecord, sections: ResumeSection[]) {
  const content = JSON.stringify({ sections });
  const [latest] = await db.getResumeHistory(cv.id, userId);
  if (latest?.content !== cv.content) await db.saveResumeHistory(userId, cv.id, cv.title, cv.templateId, cv.content);
  await db.updateResume(cv.id, userId, { content });
  await db.saveResumeHistory(userId, cv.id, cv.title, cv.templateId, content);
}

export type News = { skills?: string[]; course?: { name: string; issuer: string; date: string } };

/** Puts something new on the CV in use, exactly as the person typed it. The CV before it is kept as a version. */
export async function addNews(userId: string, { skills = [], course }: News, now = new Date()) {
  const note = () => patchRule(userId, { newsAt: now.toISOString() });
  if (!skills.length && !course) {
    await note();
    return { added: 0 };
  }
  const current = pickMain((await getRule(userId)).resumeId, await db.listResumes(userId));
  if (!current) throw new ApplicationError("PRECONDITION_FAILED", "Add your CV first.");
  let sections = resumeSections(current.content);
  if (isSampleCv(sections)) throw new ApplicationError("PRECONDITION_FAILED", "This is a sample CV, not yours. Add your own in My CV first.");

  const have = (mergeContent(sections).skills ?? []).flatMap(c => c.skills ?? []);
  const fresh = skills.map(s => s.trim()).filter((s, i, all) => s && !have.some(h => same(h, s)) && all.findIndex(o => same(o, s)) === i);
  if (fresh.length) {
    sections = withSection(sections, "skills", content => {
      const groups = content.skills?.length ? content.skills : [{ category: "Skills", skills: [] }];
      const name = groups.length === 1 ? groups[0].category : "More skills";
      const known = groups.some(g => g.category === name);
      return {
        ...content,
        skills: known
          ? groups.map(g => (g.category === name ? { ...g, skills: [...(g.skills ?? []), ...fresh] } : g))
          : [...groups, { category: name, skills: fresh }],
      };
    });
  }
  const courses = mergeContent(sections).certifications ?? [];
  const newCourse = course && !courses.some(c => same(c.name, course.name) && same(c.issuer ?? "", course.issuer));
  if (course && newCourse) {
    sections = withSection(sections, "certifications", content => ({
      ...content,
      certifications: [{ id: randomUUID().slice(0, 8), ...course }, ...(content.certifications ?? [])],
    }));
  }
  const added = fresh.length + (newCourse ? 1 : 0);
  if (added) {
    await putSections(userId, current, sections);
  }
  if (skills.length) {
    // Matching goes by the profile's skills, so a new one finds new jobs too.
    const { updatedAt: _, ...profile } = await getProfile(userId);
    await saveProfile(userId, { ...profile, skills: [...profile.skills, ...skills].slice(0, 60) });
  }
  await note();
  return { added };
}
