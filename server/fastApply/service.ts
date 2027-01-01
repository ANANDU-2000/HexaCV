/** What the browser extension needs to fill company forms, and what was really submitted there. */
import { createHash } from "crypto";
import { isSampleCv, mergeContent, resumeSections } from "@shared/applications";
import { formUrl, type CloudAnswer } from "@shared/cloudApply";
import { detailsFrom } from "@shared/details";
import { FAST_APPLY_MAX, fastUrl, NOT_KEPT, worthKeeping, type FastJob, type FastKit } from "@shared/fastApply";
import { formAnswers } from "@shared/formAnswers";
import { roleFamily } from "@shared/roles";
import type { ResumeSection } from "@shared/types";
import { mainResume } from "../applications/mainCv";
import { createApplication, getApplication, patchApplication, stable } from "../applications/store";
import { reviewJobs } from "../automation/match";
import { listItems } from "../automation/queue";
import { sendAllowance } from "../automation/sendCredits";
import { usage } from "../automation/usage";
import { changePerson } from "../cloudApply/people";
import { getSettings } from "../automation/settings";
import { getPerson, profileOf, saveAnswers, withDetails } from "../cloudApply/service";
import { cvFileName, renderCvPdf } from "../cv/pdf";
import { readIndex } from "../jobs/jobIndex";
import { getProfile } from "../jobs/profile";
import { getStore } from "../store";

/** Jobs that fit and are applied to on the company's own site. */
async function formJobs(userId: string, now: Date) {
  const { matched } = await reviewJobs(userId, await getSettings(), now);
  return matched
    .filter(job => job.jobId && !job.to && fastUrl(job.applyUrl))
    // The ones they said yes to come first.
    .sort((a, b) => Number(!!b.picked) - Number(!!a.picked))
    .slice(0, FAST_APPLY_MAX);
}

/** Applications still allowed today. The Hexa total isn't touched: the person submits these. */
async function roomToday(userId: string, now: Date) {
  const [plan, items] = await Promise.all([sendAllowance(userId, { ...(await getSettings()), requirePaid: true }, now), listItems(userId)]);
  const perDay = Math.min(plan.perDay, FAST_APPLY_MAX);
  return { perDay, left: Math.max(0, perDay - plan.other - usage(items.filter(i => !i.test), now, "Asia/Kolkata").today) };
}

export async function fastToday(userId: string, now = new Date()) {
  const [jobs, room] = await Promise.all([formJobs(userId, now), roomToday(userId, now)]);
  return { ready: Math.min(jobs.length, room.left), fits: jobs.length, perDay: room.perDay };
}

export const fastCount = async (userId: string, now = new Date()) => (await fastToday(userId, now)).ready;

/** The CV with the summary already checked for a line of work, if Hexa wrote one from this same CV. */
async function cvFor(userId: string, family: string | null, sections: ResumeSection[]): Promise<ResumeSection[]> {
  const saved = family ? await getStore().get<{ cv: string; summary: string | null }>("roleSummaries", `${userId}_${family}`) : null;
  const same = saved?.summary && saved.cv === createHash("sha256").update(stable(sections)).digest("hex");
  return same ? sections.map(s => (s.content.summary ? { ...s, content: { ...s.content, summary: saved.summary! } } : s)) : sections;
}

export async function fastKit(userId: string, now = new Date()): Promise<FastKit | null> {
  const resume = await mainResume(userId);
  if (!resume) return null;
  const [fits, room, person, wants, index] = await Promise.all([formJobs(userId, now), roomToday(userId, now), getPerson(userId, now), getProfile(userId), readIndex()]);
  const found = fits.slice(0, room.left);
  const sections = resumeSections(resume.content);
  if (isSampleCv(sections)) return null;
  const details = detailsFrom(sections, person.details ?? {}, wants.yearsExperience);
  const employers = (mergeContent(sections).experiences ?? []).map(e => e.company ?? "");
  const listed = new Map(index.entries.map(e => [e.id, e]));

  const cvs: FastKit["cvs"] = {};
  const jobs: FastJob[] = [];
  for (const job of found) {
    const entry = listed.get(job.jobId!);
    const family = roleFamily(job.title);
    const cv = family ?? "main";
    cvs[cv] ??= { name: cvFileName(sections, ""), base64: renderCvPdf(await cvFor(userId, family, sections), resume.templateId).toString("base64") };
    jobs.push({
      id: job.jobId!,
      title: job.title,
      company: job.company,
      url: formUrl(job.applyUrl) ?? fastUrl(job.applyUrl)!,
      cv,
      answers: formAnswers(details, {
        company: job.company,
        employers,
        inIndia: !entry?.country,
        placeOk: details.relocate === "Yes" || !wants.cities.length || (entry?.cities ?? []).some(c => (wants.cities as string[]).includes(c)),
      }),
    });
  }
  return { jobs, cvs, saved: person.answers, notKept: NOT_KEPT.source, profile: withDetails(profileOf(sections), details) };
}

/** The person submitted it on the company's site. Saying so twice changes nothing. */
export async function fastDone(userId: string, jobId: string, answers: CloudAnswer[], now = new Date()): Promise<void> {
  const resume = await mainResume(userId);
  if (!resume) return;
  const id = await createApplication(userId, { resumeId: resume.id, jobId });
  const { job, status } = await getApplication(userId, id);
  if (["draft", "ready"].includes(status)) {
    let first = false;
    await patchApplication(userId, id, current => {
      first = ["draft", "ready"].includes(current.status);
      return first ? { status: "applied", appliedAt: now.toISOString() } : {};
    });
    if (first) await changePerson(userId, now, p => ({ fastToday: (p.fastToday ?? 0) + 1 }));
  }
  const keep = answers.filter(a => worthKeeping(a, job.company));
  if (keep.length) await saveAnswers(userId, keep, now);
}
