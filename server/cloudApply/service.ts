/** Who may use cloud apply, how much, and what happened to each one. */
import {
  answerKey,
  DETAIL_FIELDS,
  DEFAULT_CLOUD_SETTINGS,
  formUrl,
  type CloudAnswer,
  type CloudApplication,
  type CloudSettings,
} from "@shared/cloudApply";
import { mergeContent } from "@shared/applications";
import type { QueueItem } from "@shared/automation";
import { ApplicationError, getApplication, patchApplication, type ApplicationRecord } from "../applications/store";
import { cvProblem, cvSections } from "../automation/prepare";
import { listItems } from "../automation/queue";
import { chargeSend } from "../automation/sendCredits";
import { usage } from "../automation/usage";
import { getDetails } from "../applications/mainCv";
import { detailsFrom } from "@shared/details";
import type { ResumeSection } from "@shared/types";
import { formAnswers } from "@shared/formAnswers";
import { getPass, sendRoom } from "../billing/plans";
import { cvFileName, renderCvPdf } from "../cv/pdf";
import * as db from "../db";
import { getProfile, saveProfile } from "../jobs/profile";
import { getJob } from "../jobs/search";
import { getStore } from "../store";
import { cloudKey, runInCloud, type Driver, type RunResult } from "./browser";

const RECORDS = "cloudApplications";
const SHOTS = "cloudShots";
const PEOPLE = "cloudPeople";
const USAGE = "cloudUsage";
/** Browsers open at once, everyone together. The plan allows 10. */
const AT_ONCE = 5;
/** A run that hasn't finished by now was cut off. */
const LEASE_MS = 150_000;
const TIMEZONE = "Asia/Kolkata";

type Person = {
  userId: string;
  consentAt: string | null;
  answers: CloudAnswer[];
  details?: Record<string, string>;
  freeUsed: number;
  day: string;
  runsToday: number;
  sentToday: number;
};

export type Month = {
  runs: number;
  seconds: number;
  sent: number;
  handover: number;
  failed: number;
  days: Record<string, number>;
  open: { userId: string; until: number }[];
};

const refuse = (message: string): never => {
  throw new ApplicationError("PRECONDITION_FAILED", message);
};

const dayOf = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: TIMEZONE });
const recordId = (applicationId: string) => applicationId;
const emptyMonth = (): Month => ({ runs: 0, seconds: 0, sent: 0, handover: 0, failed: 0, days: {}, open: [] });

export async function getCloudSettings(): Promise<CloudSettings> {
  return { ...DEFAULT_CLOUD_SETTINGS, ...(await getStore().get<Partial<CloudSettings>>("config", "cloudApply")) };
}

export async function saveCloudSettings(patch: Partial<CloudSettings>): Promise<CloudSettings> {
  const next = { ...(await getCloudSettings()), ...patch };
  await getStore().set("config", "cloudApply", next);
  return next;
}

export async function monthUsage(now = new Date()): Promise<Month> {
  return { ...emptyMonth(), ...(await getStore().get<Month>(USAGE, dayOf(now).slice(0, 7))) };
}

export async function getPerson(userId: string, now = new Date()): Promise<Person> {
  const saved = await getStore().get<Person>(PEOPLE, userId);
  const today = dayOf(now);
  const base: Person = { userId, consentAt: null, answers: [], freeUsed: 0, day: today, runsToday: 0, sentToday: 0, ...saved };
  return base.day === today ? base : { ...base, day: today, runsToday: 0, sentToday: 0 };
}

export const cloudUsers = async () => (await getStore().list<Person>(PEOPLE)).filter(p => p.consentAt).length;

const savePerson = (person: Person) => getStore().set(PEOPLE, person.userId, person);

/** How many more this person can send, and why not when it's none. */
export async function allowance(userId: string, now = new Date()) {
  const [user, pass, settings, person] = await Promise.all([db.getUser(userId), getPass(userId), getCloudSettings(), getPerson(userId, now)]);
  if (user?.suspended) return { paid: false, left: 0, reason: "This account is suspended." };
  if (user?.role === "admin") return { paid: true, left: 99, reason: null };
  const room = sendRoom(pass);
  if (room) {
    const emailed = usage((await listItems(userId)).filter(i => !i.test), now, TIMEZONE).today;
    const today = Math.max(0, room.perDay - emailed - person.sentToday);
    const left = Math.min(room.left, today);
    const reason = left > 0 ? null : room.left <= 0 ? "Your pass has no sends left." : "You've reached today's limit on your pass.";
    return { paid: true, left: Number.isFinite(left) ? left : 99, reason };
  }
  const left = Math.max(0, settings.freeTotal - person.freeUsed);
  return { paid: false, left, reason: left ? null : `You've used your ${settings.freeTotal} free cloud applications. Get a pass to keep going.` };
}

export async function cloudState(userId: string, now = new Date()) {
  const [settings, person, room] = await Promise.all([getCloudSettings(), getPerson(userId, now), allowance(userId, now)]);
  const details = await getDetails(userId);
  return { available: settings.enabled && !!cloudKey(), consented: !!person.consentAt, details, ...room };
}

export async function consent(userId: string, now = new Date()) {
  await savePerson({ ...(await getPerson(userId, now)), consentAt: now.toISOString() });
}

export async function saveAnswers(userId: string, answers: CloudAnswer[], now = new Date()) {
  const person = await getPerson(userId, now);
  const next = new Map(person.answers.map(a => [answerKey(a.label), a]));
  for (const answer of answers) {
    if (answer.value.trim()) next.set(answerKey(answer.label), { label: answer.label, value: answer.value.trim() });
    else next.delete(answerKey(answer.label));
  }
  await savePerson({ ...person, answers: Array.from(next.values()).slice(-100) });
}

/** Changes only the answers given; an empty one is taken away. */
export async function saveDetails(userId: string, input: Record<string, string>, now = new Date()) {
  const blank = await getPerson(userId, now);
  // A form being filled at the same time writes here too.
  await getStore().transaction(async tx => {
    const person = (await tx.get<Person>(PEOPLE, userId)) ?? blank;
    const details = { ...person.details };
    for (const { id } of DETAIL_FIELDS) {
      const value = input[id]?.trim().slice(0, 300);
      if (value) details[id] = value;
      else if (value === "") delete details[id];
    }
    tx.set(PEOPLE, userId, { ...person, details });
  });
  // Matching and forms go by the same years.
  const years = Math.floor(parseFloat(input.experience ?? ""));
  const profile = await getProfile(userId);
  if (years >= 0 && years <= 50 && years !== profile.yearsExperience) await saveProfile(userId, { ...profile, yearsExperience: years });
}

/** What the person set up once wins over what the CV says. */
export function withDetails(profile: Record<string, string>, details: Record<string, string>) {
  const names: Record<string, string> = { phone: "phone", city: "city", linkedin: "linkedin", github: "github", website: "portfolio", currentTitle: "currentRole", experience: "yearsExperience", expectedCtc: "expectedCtc", noticePeriod: "noticePeriod" };
  const next = { ...profile };
  for (const [id, name] of Object.entries(names)) if (details[id]) next[name] = details[id];
  return next;
}

/** What the form filler may type, taken from the CV that is being attached. */
export const profileFrom = (app: ApplicationRecord): Record<string, string> => ({ ...profileOf(cvSections(app)), coverLetter: app.coverLetter ?? "" });

export function profileOf(sections: ResumeSection[]): Record<string, string> {
  const header = mergeContent(sections).header;
  const links = header?.links ?? [];
  const find = (pattern: RegExp) => links.find(l => pattern.test(l.url))?.url ?? "";
  return {
    fullName: header?.name ?? "",
    email: header?.email ?? "",
    phone: header?.phone ?? "",
    city: header?.location ?? "",
    linkedin: find(/linkedin\./i),
    github: find(/github\./i),
    portfolio: links.find(l => !/linkedin\.|github\./i.test(l.url))?.url ?? "",
    currentRole: header?.jobTitle ?? "",
  };
}

/** Takes a browser slot, or says why there isn't one. */
async function reserve(userId: string, settings: CloudSettings, now: Date) {
  const today = dayOf(now);
  await getStore().transaction(async tx => {
    const month = { ...emptyMonth(), ...(await tx.get<Month>(USAGE, today.slice(0, 7))) };
    const saved = await tx.get<Person>(PEOPLE, userId);
    const person = saved ?? { userId, consentAt: null, answers: [], freeUsed: 0, day: today, runsToday: 0, sentToday: 0 };
    const runs = person.day === today ? person.runsToday : 0;
    const open = month.open.filter(o => o.until > now.getTime());
    if (open.some(o => o.userId === userId)) refuse("One of yours is running. Wait for it to finish.");
    if (month.seconds >= settings.monthlyHours * 3600 || (month.days[today] ?? 0) >= settings.dailyRuns) {
      refuse("Cloud apply is full for now. Try later, or apply on the employer's page.");
    }
    if (runs >= settings.userDailyRuns) refuse("You've used today's cloud runs. Try again tomorrow.");
    if (open.length >= AT_ONCE) refuse("All cloud browsers are busy. Try again in a minute.");
    tx.set(USAGE, today.slice(0, 7), {
      ...month,
      runs: month.runs + 1,
      days: { ...month.days, [today]: (month.days[today] ?? 0) + 1 },
      open: [...open, { userId, until: now.getTime() + LEASE_MS }],
    });
    tx.set(PEOPLE, userId, { ...person, day: today, runsToday: runs + 1, sentToday: person.day === today ? person.sentToday : 0 });
  });
}

async function release(userId: string, seconds: number, result: "sent" | "handover" | "failed" | null, now: Date) {
  const month = dayOf(now).slice(0, 7);
  await getStore().transaction(async tx => {
    const current = { ...emptyMonth(), ...(await tx.get<Month>(USAGE, month)) };
    tx.set(USAGE, month, {
      ...current,
      seconds: current.seconds + seconds,
      ...(result && { [result]: current[result] + 1 }),
      open: current.open.filter(o => o.userId !== userId),
    });
  });
}

export async function getCloudRecord(userId: string, applicationId: string, now = new Date()) {
  const saved = await getStore().get<CloudApplication>(RECORDS, recordId(applicationId));
  if (!saved || saved.userId !== userId) return null;
  // A send that was cut off may have gone.
  const record: CloudApplication =
    saved.status === "sending" && now.getTime() - Date.parse(saved.updatedAt) > LEASE_MS
      ? { ...saved, status: "unconfirmed", note: "The send was cut off. Look for the employer's email before applying again." }
      : saved;
  const shot = await getStore().get<{ image: string }>(SHOTS, recordId(applicationId));
  return { ...record, screenshot: shot?.image ?? null };
}

/** A form filled with an earlier CV must be filled and looked over again before it can go. */
export async function forgetFilledForm(applicationId: string): Promise<void> {
  await Promise.all([getStore().delete(RECORDS, recordId(applicationId)), getStore().delete(SHOTS, recordId(applicationId))]);
}

/** Fills the form in the cloud. With `submit`, sends it if nothing is left for the person. */
export async function runCloudApply(userId: string, applicationId: string, submit: boolean, now = new Date(), drive: Driver = runInCloud) {
  const settings = await getCloudSettings();
  if (!settings.enabled || !cloudKey()) refuse("Cloud apply is off right now.");
  const person = await getPerson(userId, now);
  if (!person.consentAt) refuse("Agree to cloud apply first.");
  const room = await allowance(userId, now);
  if (room.left <= 0) throw new ApplicationError("PAYMENT_REQUIRED", room.reason ?? "No sends left.");

  const app = await getApplication(userId, applicationId);
  if (!["draft", "ready"].includes(app.status)) refuse("You already applied to this one or closed it.");
  const job = app.jobId ? await getJob(app.jobId) : null;
  if (!job || job.status !== "open") refuse("This job is no longer open in our list.");
  const url = formUrl(job!.applyUrl) ?? refuse("Cloud apply works on Greenhouse, Lever and Ashby forms only.");

  const before = await getCloudRecord(userId, applicationId, now);
  if (before?.status === "sent") refuse("You already sent this one.");
  if (before?.status === "sending") refuse("It is being sent now.");
  if (before?.status === "unconfirmed") refuse("It may already have gone. Look for the employer's email first.");
  if (submit && before?.status !== "review") refuse("Fill the form and look it over first.");

  const problem = cvProblem(app);
  if (problem) refuse(problem);
  const cv = renderCvPdf(cvSections(app), app.templateId);
  const wants = await getProfile(userId);
  const details = detailsFrom(cvSections(app), person.details ?? {}, wants.yearsExperience);
  const answers = formAnswers(details, {
    company: app.job.company,
    employers: (mergeContent(cvSections(app)).experiences ?? []).map(e => e.company ?? ""),
    inIndia: !job!.country,
    placeOk: details.relocate === "Yes" || !wants.cities.length || (job!.cities ?? []).some(c => (wants.cities as string[]).includes(c)),
  });
  await reserve(userId, settings, now);

  const id = recordId(applicationId);
  const record = (status: CloudApplication["status"], rest: Partial<CloudApplication> = {}): CloudApplication => ({
    id, userId, applicationId, url,
    title: app.job.title,
    company: app.job.company,
    status,
    questions: [],
    cvAttached: false,
    note: null,
    updatedAt: new Date().toISOString(),
    ...rest,
  });
  const started = Date.now();
  let result: RunResult;
  try {
    if (submit) await getStore().set(RECORDS, id, record("sending", { cvAttached: true }));
    result = await drive({ url, cv, fileName: cvFileName(cvSections(app), app.job.company), profile: withDetails(profileFrom(app), details), answers: person.answers, submit,
      details: answers,
    });
  } catch (error) {
    await release(userId, Math.round((Date.now() - started) / 1000), "failed", now);
    console.warn("[cloudApply] run failed:", error instanceof Error ? error.message : error);
    // The driver only throws before Submit is pressed, so this is safe to try again.
    if (submit) await getStore().set(RECORDS, id, record("review", { note: "That didn't work. Nothing was sent." }));
    throw new ApplicationError("PRECONDITION_FAILED", "The cloud browser couldn't open this form. Nothing was sent.");
  }

  const gone = result.outcome !== "filled";
  const needsPerson = !gone && (result.challenge || !result.cvAttached || (!!result.note && !result.questions.length));
  const status = result.outcome === "filled" ? (needsPerson ? "handover" : "review") : result.outcome;
  await release(userId, Math.round((Date.now() - started) / 1000), result.outcome === "sent" ? "sent" : needsPerson ? "handover" : null, now);
  await getStore().set(RECORDS, id, record(status, { questions: result.questions, cvAttached: result.cvAttached, note: result.note }));
  if (result.screenshot) await getStore().set(SHOTS, id, { id, userId, image: result.screenshot });

  if (gone) {
    const pass = await getPass(userId);
    const paid = !!sendRoom(pass);
    // A pass is charged only for a confirmed one. A free one is used up either way, as it may have gone.
    if (paid && result.outcome === "sent") await chargeSend({ id: `cloud_${id}`, userId, test: false } as QueueItem, null, now);
    const latest = await getPerson(userId, now);
    await savePerson({ ...latest, sentToday: latest.sentToday + 1, freeUsed: latest.freeUsed + (paid ? 0 : 1) });
  }
  if (result.outcome === "sent") {
    await patchApplication(userId, applicationId, () => ({ status: "applied", appliedAt: new Date().toISOString() }));
  }
  return getCloudRecord(userId, applicationId);
}
