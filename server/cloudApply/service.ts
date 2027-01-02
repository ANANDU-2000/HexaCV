/** Who may use cloud apply, how much, and what happened to each one. */
import {
  answerKey,
  DETAIL_FIELDS,
  DEFAULT_CLOUD_SETTINGS,
  formUrl,
  type CloudAnswer,
  type CloudApplication,
  type CloudSettings,
  type FormLive,
} from "@shared/cloudApply";
import { mergeContent } from "@shared/applications";
import type { QueueItem } from "@shared/automation";
import { ApplicationError, getApplication, patchApplication, type ApplicationRecord } from "../applications/store";
import { cvProblem, cvSections } from "../automation/prepare";
import { listItems } from "../automation/queue";
import { chargeSend, sendAllowance } from "../automation/sendCredits";
import { getSettings } from "../automation/settings";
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
import { cloudKey, cloudReady, runInCloud, type Driver, type RunInput, type RunResult } from "./browser";
import { cancelJob, CLAIMED_MS, claimJob, closeJob, createJob, enqueue, forgetJob, getJobRun, WAITING_MS, type Start } from "./jobs";
import type { RunReport } from "./own";
import { changePerson, dayOf, getPerson, PEOPLE, personFrom, type Person } from "./people";

const RECORDS = "cloudApplications";
const SHOTS = "cloudShots";
const USAGE = "cloudUsage";
/** Browsers open at once, everyone together. The plan allows 10. */
const AT_ONCE = 5;
/** A run that hasn't finished by now was cut off. */
const LEASE_MS = 150_000;
const TIMEZONE = "Asia/Kolkata";
/** Most forms one person can send in the cloud on one day. */
const SENT_A_DAY = 10;

export type Month = {
  runs: number;
  /** In CloudBrowser. */
  seconds: number;
  /** In our own browser, from the moment it was asked for. */
  ownSeconds: number;
  sent: number;
  handover: number;
  failed: number;
  days: Record<string, number>;
  open: { userId: string; until: number; own?: boolean }[];
};

const refuse = (message: string): never => {
  throw new ApplicationError("PRECONDITION_FAILED", message);
};

const recordId = (applicationId: string) => applicationId;
const emptyMonth = (): Month => ({ runs: 0, seconds: 0, ownSeconds: 0, sent: 0, handover: 0, failed: 0, days: {}, open: [] });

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

export { getPerson };

export const cloudUsers = async () => (await getStore().list<Person>(PEOPLE)).filter(p => p.consentAt).length;

/** How many more this person can send, and why not when it's none. */
export async function allowance(userId: string, now = new Date()) {
  const [user, pass, person, settings] = await Promise.all([db.getUser(userId), getPass(userId), getPerson(userId, now), getSettings()]);
  if (user?.suspended) return { paid: false, left: 0, reason: "This account is suspended." };
  if (user?.role === "admin") return { paid: true, left: 99, reason: null };
  const paid = !!sendRoom(pass);
  const room = await sendAllowance(userId, { ...settings, requirePaid: true }, now);
  const emailed = usage((await listItems(userId)).filter(i => !i.test), now, TIMEZONE).today;
  const cloud = SENT_A_DAY - person.sentToday;
  const left = Math.max(0, Math.min(room.left, room.perDay - emailed - room.other, cloud));
  const reason =
    left > 0 ? null
    : room.left <= 0 ? (paid ? "Your pass has no sends left." : "Your free applications are used. Get a pass to keep going.")
    : cloud <= 0 ? `Hexa sends up to ${SENT_A_DAY} forms a day. Try again tomorrow.`
    : paid ? "You've reached today's limit on your pass."
    : "You've reached today's free limit. Try again tomorrow.";
  return { paid, left, reason };
}

const isAdmin = async (userId: string) => (await db.getUser(userId))?.role === "admin";

export async function cloudState(userId: string, now = new Date()) {
  const [settings, person, room, admin, details] = await Promise.all([getCloudSettings(), getPerson(userId, now), allowance(userId, now), isAdmin(userId), getDetails(userId)]);
  const own = settings.provider === "own";
  return { available: cloudReady(settings, admin), own, backup: own && !!cloudKey() && settings.monthlyHours > 0, consented: !!person.consentAt, details, ...room };
}

export async function consent(userId: string, now = new Date()) {
  await changePerson(userId, now, () => ({ consentAt: now.toISOString() }));
}

export async function saveAnswers(userId: string, answers: CloudAnswer[], now = new Date()) {
  await changePerson(userId, now, person => {
    const next = new Map(person.answers.map(a => [answerKey(a.label), a]));
    for (const answer of answers) {
      if (answer.value.trim()) next.set(answerKey(answer.label), { label: answer.label, value: answer.value.trim() });
      else next.delete(answerKey(answer.label));
    }
    return { answers: Array.from(next.values()).slice(-100) };
  });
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

/** Takes a browser slot, or says why there isn't one. Returns which browser: ours first when it is on. */
async function reserve(userId: string, settings: CloudSettings, now: Date): Promise<boolean> {
  const today = dayOf(now);
  return getStore().transaction(async tx => {
    const month = { ...emptyMonth(), ...(await tx.get<Month>(USAGE, today.slice(0, 7))) };
    const saved = await tx.get<Person>(PEOPLE, userId);
    const person = personFrom(saved, userId, now);
    const runs = person.runsToday;
    const open = month.open.filter(o => o.until > now.getTime());
    // A run of ours that never reported still cost its time.
    const ownSeconds = month.ownSeconds + month.open.filter(o => o.own && o.until <= now.getTime()).length * (CLAIMED_MS / 1000);
    const own = settings.provider === "own" && ownSeconds < settings.ownMonthlyHours * 3600;
    if (open.some(o => o.userId === userId)) refuse("One of yours is running. Wait for it to finish.");
    if ((!own && (!cloudKey() || month.seconds >= settings.monthlyHours * 3600)) || (month.days[today] ?? 0) >= settings.dailyRuns) {
      refuse("Cloud apply is full for now. Try later, or apply on the employer's page.");
    }
    if (runs >= settings.userDailyRuns) refuse("You've used today's cloud runs. Try again tomorrow.");
    if (open.length >= AT_ONCE) refuse("All cloud browsers are busy. Try again in a minute.");
    tx.set(USAGE, today.slice(0, 7), {
      ...month,
      ownSeconds,
      runs: month.runs + 1,
      days: { ...month.days, [today]: (month.days[today] ?? 0) + 1 },
      open: [...open, { userId, until: now.getTime() + (own ? WAITING_MS + CLAIMED_MS : LEASE_MS), ...(own && { own }) }],
    });
    tx.set(PEOPLE, userId, { ...person, runsToday: runs + 1 });
    return own;
  });
}

async function release(userId: string, seconds: number, result: "sent" | "handover" | "failed" | null, now: Date, own = false) {
  const month = dayOf(now).slice(0, 7);
  await getStore().transaction(async tx => {
    const current = { ...emptyMonth(), ...(await tx.get<Month>(USAGE, month)) };
    tx.set(USAGE, month, {
      ...current,
      ...(own ? { ownSeconds: current.ownSeconds + seconds } : { seconds: current.seconds + seconds }),
      ...(result && { [result]: current[result] + 1 }),
      open: current.open.filter(o => o.userId !== userId),
    });
  });
}

export async function getCloudRecord(userId: string, applicationId: string, now = new Date()) {
  const saved = await getStore().get<CloudApplication>(RECORDS, recordId(applicationId));
  if (!saved || saved.userId !== userId) return null;
  const record = await settled(saved, now);
  // A run that is going on is asked about again and again, and its old picture is no use.
  if (isRunning(record)) return { ...record, screenshot: null };
  const shot = await getStore().get<{ image: string }>(SHOTS, recordId(applicationId));
  return { ...record, screenshot: shot?.image ?? null };
}

const isRunning = ({ status }: CloudApplication) => status === "filling" || status === "sending";

async function withLive(record: CloudApplication) {
  const run = isRunning(record) && record.runId ? await getJobRun(record.id, record.runId) : null;
  const live: FormLive | null = isRunning(record) ? { since: run?.createdAt ?? record.updatedAt, submit: record.status === "sending", progress: run?.progress ?? null } : null;
  const { applicationId, title, company, status, note, updatedAt } = record;
  return { applicationId, title, company, status, note, updatedAt, questions: record.questions.length, live };
}

/** How far one form has got. Small, as it is asked for every second or two. */
export async function liveForm(userId: string, applicationId: string, now = new Date()) {
  const saved = await getStore().get<CloudApplication>(RECORDS, recordId(applicationId));
  return saved?.userId === userId ? withLive(await settled(saved, now)) : null;
}

/** Every form Hexa has filled or is filling for this person. */
export async function listForms(userId: string, now = new Date()) {
  const rows = await getStore().list<CloudApplication>(RECORDS, { where: [["userId", "==", userId]] });
  return Promise.all(rows.map(async row => withLive(await settled(row, now))));
}

/** What a run that stopped without an answer means. A send that was cut off may have gone. */
async function settled(saved: CloudApplication, now: Date): Promise<CloudApplication> {
  if (saved.status !== "sending" && saved.status !== "filling") return saved;
  const run = saved.runId ? await getJobRun(saved.id, saved.runId) : null;
  const limit = !saved.runId ? LEASE_MS : run?.claimedAt ? CLAIMED_MS : WAITING_MS;
  if (now.getTime() - Date.parse(run?.claimedAt ?? saved.updatedAt) <= limit) return saved;
  // Our browser never took it, and now it can't.
  const safe = saved.status === "filling" || (!!run && !run.claimedAt);
  if (!safe) return { ...saved, status: "unconfirmed", note: "The send was cut off. Look for the employer's email before applying again." };
  return { ...saved, status: saved.status === "filling" ? "failed" : "review", note: "That didn't work. Nothing was sent. Try again." };
}

/** A form filled with an earlier CV must be filled and looked over again before it can go. */
export async function forgetFilledForm(applicationId: string): Promise<void> {
  await Promise.all([forgetJob(recordId(applicationId)), getStore().delete(RECORDS, recordId(applicationId)), getStore().delete(SHOTS, recordId(applicationId))]);
}

/** Everything a browser needs for one form, with every reason not to start checked. */
async function prepare(userId: string, applicationId: string, now: Date): Promise<{ input: Omit<RunInput, "submit">; job: { title: string; company: string } }> {
  const person = await getPerson(userId, now);
  if (!person.consentAt) refuse("Agree to cloud apply first.");
  const room = await allowance(userId, now);
  if (room.left <= 0) throw new ApplicationError("PAYMENT_REQUIRED", room.reason ?? "No sends left.");

  const app = await getApplication(userId, applicationId);
  if (!["draft", "ready"].includes(app.status)) refuse("You already applied to this one or closed it.");
  const job = app.jobId ? await getJob(app.jobId) : null;
  if (!job || job.status !== "open") refuse("This job is no longer open in our list.");
  const url = formUrl(job!.applyUrl) ?? refuse("Cloud apply works on Greenhouse, Lever and Ashby forms only.");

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
  return {
    input: { url, cv, fileName: cvFileName(cvSections(app), app.job.company), profile: withDetails(profileFrom(app), details), answers: person.answers, details: answers },
    job: { title: app.job.title, company: app.job.company },
  };
}

/**
 * Fills the form in the cloud. With `submit`, sends it if nothing is left for the person.
 * CloudBrowser is waited for. Ours runs in the background: the record says "filling" or
 * "sending" until it reports.
 */
export async function runCloudApply(userId: string, applicationId: string, submit: boolean, now = new Date(), drive: Driver = runInCloud, start: Start = enqueue) {
  const settings = await getCloudSettings();
  if (!cloudReady(settings, await isAdmin(userId))) refuse("Cloud apply is off right now.");
  const before = await getCloudRecord(userId, applicationId, now);
  if (before?.status === "sent") refuse("You already sent this one.");
  if (before?.status === "sending") refuse("It is being sent now.");
  if (before?.status === "filling") refuse("It is being filled now.");
  if (before?.status === "unconfirmed") refuse("It may already have gone. Look for the employer's email first.");
  if (submit && before?.status !== "review") refuse("Fill the form and look it over first.");
  const { input, job } = await prepare(userId, applicationId, now);
  const own = await reserve(userId, settings, now);

  const id = recordId(applicationId);
  const base: CloudApplication = {
    id, userId, applicationId, url: input.url, ...job,
    status: submit ? "sending" : "filling",
    questions: [], cvAttached: submit, note: null, updatedAt: now.toISOString(),
  };
  if (own) {
    const task = await createJob(id, userId, { ...input, submit }, now);
    await getStore().set(RECORDS, id, { ...base, runId: task.runId });
    try {
      await start(task);
      return getCloudRecord(userId, applicationId, now);
    } catch (error) {
      console.warn("[cloudApply] our browser was not reached:", error instanceof Error ? error.message : error);
      // It may have been asked after all. Then it keeps the job.
      if (!(await cancelJob(id, task.runId))) return getCloudRecord(userId, applicationId, now);
    }
    if (!(await backup(settings, now))) {
      await release(userId, 0, "failed", now, true);
      return failed(base);
    }
  }
  return inCloudBrowser(base, { ...input, submit }, now, drive, now);
}

/** CloudBrowser can stand in: it has its key and hours left. */
const backup = async (settings: CloudSettings, now: Date) => !!cloudKey() && (await monthUsage(now)).seconds < settings.monthlyHours * 3600;

const WHY = {
  page: "The company's page didn't open. Nothing was sent. Try again later.",
  slow: "The company's page was too slow. Nothing was sent. Try again later.",
};
const FAILED = "The cloud browser couldn't open this form. Nothing was sent.";

/** Nothing was sent. A form already looked over keeps its place. */
async function failed(base: CloudApplication, note = "Our browser stopped. Nothing was sent. Try again."): Promise<never> {
  const { runId: _, ...rest } = base;
  await getStore().set(RECORDS, base.id, { ...rest, status: base.status === "sending" ? "review" : "failed", note, updatedAt: new Date().toISOString() });
  throw new ApplicationError("PRECONDITION_FAILED", FAILED);
}

async function inCloudBrowser(base: CloudApplication, input: RunInput, now: Date, drive: Driver, slot: Date) {
  const started = Date.now();
  const seconds = () => Math.round((Date.now() - started) / 1000);
  const { runId: _, ...rest } = base;
  const running = { ...rest, updatedAt: new Date().toISOString() };
  let result: RunResult;
  try {
    await getStore().set(RECORDS, base.id, running);
    result = await drive(input);
  } catch (error) {
    console.warn("[cloudApply] run failed:", error instanceof Error ? error.message : error);
    await release(base.userId, seconds(), "failed", slot);
    // The driver only throws before Submit is pressed, so this is safe to try again.
    return failed(running);
  }
  return finish(running, result, seconds(), now, slot, false);
}

/** Our browser asks for its job. */
export const giveJob = (id: string, token: string, now = new Date()) => claimJob(id, token, now);

/** Our browser reports. Each job is taken once, so a second report changes nothing. */
export async function takeReport(id: string, token: string, report: RunReport, now = new Date(), drive: Driver = runInCloud): Promise<void> {
  const run = await closeJob(id, token);
  if (!run) return;
  const slot = new Date(run.createdAt);
  const seconds = Math.max(0, Math.round((now.getTime() - slot.getTime()) / 1000));
  const saved = await getStore().get<CloudApplication>(RECORDS, id);
  // The person deleted it, or changed the CV, while it ran.
  if (!saved || saved.runId !== run.runId) return release(run.userId, seconds, null, slot, true);
  if ("result" in report) return void (await finish(saved, report.result, seconds, now, slot, true));

  const settings = await getCloudSettings();
  if (report.failed === "open" && (await backup(settings, now))) {
    // Ours never opened, so nothing was pressed and the other browser may have it.
    try {
      const { input } = await prepare(run.userId, saved.applicationId, now);
      await getStore().transaction(async tx => {
        const key = dayOf(slot).slice(0, 7);
        const month = { ...emptyMonth(), ...(await tx.get<Month>(USAGE, key)) };
        tx.set(USAGE, key, { ...month, ownSeconds: month.ownSeconds + seconds });
      });
      await inCloudBrowser(saved, { ...input, submit: saved.status === "sending" }, now, drive, slot);
      return;
    } catch (error) {
      if (!(error instanceof ApplicationError)) throw error;
      if (error.message === FAILED) return;
    }
  }
  await release(run.userId, seconds, "failed", slot, true);
  await failed(saved, "why" in report && report.why ? WHY[report.why] : undefined).catch(() => {});
}

/** Writes down what happened, and counts it. */
async function finish(base: CloudApplication, result: RunResult, seconds: number, now: Date, slot: Date, own: boolean) {
  const { id, userId, applicationId } = base;
  const gone = result.outcome !== "filled";
  const needsPerson = !gone && (result.challenge || !result.cvAttached || (!!result.note && !result.questions.length));
  const status = result.outcome === "filled" ? (needsPerson ? "handover" : "review") : result.outcome;
  await release(userId, seconds, result.outcome === "sent" ? "sent" : needsPerson ? "handover" : null, slot, own);
  const { runId: _, ...rest } = base;
  await getStore().set(RECORDS, id, { ...rest, status, questions: result.questions, cvAttached: result.cvAttached, note: result.note, updatedAt: new Date().toISOString() });
  if (result.screenshot) await getStore().set(SHOTS, id, { id, userId, image: result.screenshot });

  if (gone) {
    const pass = await getPass(userId);
    const paid = !!sendRoom(pass);
    // A pass is charged only for a confirmed one. A free one is used up either way, as it may have gone.
    if (paid && result.outcome === "sent") await chargeSend({ id: `cloud_${id}`, userId, test: false } as QueueItem, null, now);
    await changePerson(userId, now, p => ({ sentToday: p.sentToday + 1, freeUsed: p.freeUsed + (paid ? 0 : 1) }));
  }
  if (result.outcome === "sent") {
    await patchApplication(userId, applicationId, () => ({ status: "applied", appliedAt: new Date().toISOString() }));
  }
  return getCloudRecord(userId, applicationId);
}
