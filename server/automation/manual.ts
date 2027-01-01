/**
 * Sending one application yourself, from its own page. It shares the queue, the
 * claim step and the limits with Auto Apply, and never changes Auto Apply's
 * settings or state: it works whether that is on or off.
 */
import type { QueueItem } from "@shared/automation";
import { workRestriction } from "@shared/workRules";
import { ApplicationError, getApplication, patchApplication, type ApplicationRecord } from "../applications/store";
import { PdfError, renderCvPdf } from "../cv/pdf";
import type { GmailDeps } from "../gmail/client";
import { getConnection } from "../gmail/connection";
import { getPost } from "../hiring/posts";
import { readIndex } from "../jobs/jobIndex";
import { getStore } from "../store";
import { getRule, planAllows } from "./access";
import { rememberContact } from "./contacts";
import { cvSections } from "./prepare";
import { getItem, listItems, logActivity, QUEUE, queueId, recentAddresses, removeItem } from "./queue";
import { sendOne, tooSoon } from "./send";
import { NEEDS_PASS } from "./sendCredits";
import { getSettings } from "./settings";
import { emailsPerDay, usage } from "./usage";

const MAX_AHEAD_DAYS = 60;

const refuse = (message: string): never => {
  throw new ApplicationError("PRECONDITION_FAILED", message);
};

/** The listing behind an application, while it is still shown. */
export async function listingFor(app: ApplicationRecord) {
  if (!app.jobId) return null;
  const entry = (await readIndex()).entries.find(e => e.id === app.jobId);
  return entry && !entry.hidden ? entry : null;
}

/** The address comes from the listing or the person's own hiring post, never from the request. */
export async function recipientFor(userId: string, app: ApplicationRecord): Promise<string | null> {
  if (app.jobId) return (await listingFor(app))?.applyEmail ?? null;
  const prefix = `${userId}_p`;
  if (!app.id.startsWith(prefix)) return null;
  return (await getPost(userId, app.id.slice(prefix.length)))?.email || null;
}

export async function itemsFor(userId: string, applicationId: string) {
  return (await listItems(userId)).filter(i => i.applicationId === applicationId);
}

/** Checks everything, then puts one email in the queue for `at`. */
async function enqueue(
  userId: string,
  applicationId: string,
  test: boolean,
  at: Date,
  now: Date,
  mayWork = false
): Promise<QueueItem> {
  const settings = await getSettings();
  if (!settings.enabled) refuse("Sending is switched off right now.");
  if (!test && settings.forceSafeMode) refuse("Emails to employers are paused for now. You can still send a test to yourself.");
  if (!(await planAllows(userId, settings))) refuse(NEEDS_PASS);
  if ((await getConnection(userId))?.status !== "connected") refuse("Connect Gmail first.");

  const app = await getApplication(userId, applicationId);
  if (!app.email?.subject.trim() || !app.email.body.trim()) refuse("Write the email first.");
  if (!test && !["draft", "ready"].includes(app.status)) refuse("You already applied to this one or closed it.");
  const to = (await recipientFor(userId, app)) ?? refuse("This job gives no application email. Apply on the employer's site.");
  if (!test && !mayWork && workRestriction(app.job.description)) {
    refuse("This listing limits who may work there. Confirm that you can before sending.");
  }
  try {
    renderCvPdf(cvSections(app), app.templateId);
  } catch (error) {
    if (error instanceof PdfError) refuse(error.message);
    throw error;
  }

  const id = queueId(userId, app.job.company, app.job.title, to, test);
  const items = await listItems(userId);
  const others = items.filter(i => i.id !== id);
  if (!test && recentAddresses(others.filter(i => !i.test && i.applicationId !== applicationId), now).has(to.toLowerCase())) {
    refuse("You emailed that address in the last 30 days.");
  }
  const rule = await getRule(userId);
  const used = usage(others.filter(i => i.test === test), now, rule.timezone);
  const daily = Math.min(rule.dailyLimit, settings.maxDailyLimit);
  const weekly = Math.min(rule.weeklyLimit, settings.maxWeeklyLimit);
  if (at <= now && used.today >= daily) refuse(`You've reached today's limit of ${daily} emails.`);
  const warm = emailsPerDay(items, now);
  if (!test && at <= now && used.today >= warm) refuse(tooSoon(warm));
  if (at <= now && used.week >= weekly) refuse(`You've reached this week's limit of ${weekly} emails.`);
  const monthly = Math.min(rule.monthlyLimit, settings.maxMonthlyLimit);
  if (at <= now && used.month >= monthly) refuse(`You've reached the ${monthly} emails allowed in 30 days.`);

  const stamp = now.toISOString();
  const item: QueueItem = {
    id,
    userId,
    jobId: app.jobId,
    postId: app.jobId ? null : applicationId.slice(`${userId}_p`.length),
    applicationId,
    title: app.job.title,
    company: app.job.company,
    to,
    test,
    manual: true,
    ...(mayWork && { mayWork }),
    status: "scheduled",
    scheduledAt: at.toISOString(),
    claimedAt: null,
    sentAt: null,
    attempts: 0,
    messageId: null,
    error: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
  // One that failed, was cancelled or only went to yourself can be queued again. A real one that went cannot.
  await getStore().transaction(async tx => {
    const current = await tx.get<QueueItem>(QUEUE, id);
    if (current?.status === "sent" && !current.test) refuse("You already sent this one.");
    if (current?.status === "sending") refuse("It is being sent now.");
    if (current?.status === "check") refuse("It may already have gone. Check your Sent folder first.");
    const runs = test && current?.createdAt.slice(0, 10) === stamp.slice(0, 10) ? current.testRuns ?? 1 : 0;
    if (runs >= daily) refuse("You've sent enough tests of this one today.");
    tx.set(QUEUE, id, test ? { ...item, testRuns: runs + 1 } : item);
  });
  // Takes the place of whatever was already waiting for this job. A test leaves a real one alone.
  for (const waiting of items) {
    if (waiting.id !== id && waiting.applicationId === applicationId && ["confirm", "scheduled"].includes(waiting.status) && (!test || waiting.test)) {
      await removeItem(waiting.id);
    }
  }
  // Sending to an address after seeing it is the yes, so it isn't asked again.
  const listing = test ? null : await listingFor(app);
  if (listing?.emailBasis === "contact") {
    await rememberContact(userId, { company: listing.company, source: listing.source, email: to });
  }
  await patchApplication(userId, applicationId, current => ({
    delivery: { status: "scheduled", to, test, at: item.scheduledAt, messageId: null },
    ...(current.status === "draft" && { status: "ready" }),
  }));
  return item;
}

/** Sends inside the request, at any hour, with the same claim step the scheduler uses. */
export async function sendNow(
  userId: string,
  applicationId: string,
  test: boolean,
  now = new Date(),
  gmail?: GmailDeps,
  mayWork = false
) {
  const item = await enqueue(userId, applicationId, test, now, now, mayWork);
  await sendOne(item, await getRule(userId), await getSettings(), now, gmail, true);
  const after = await getItem(item.id);
  if (after?.status === "check") refuse("Gmail didn't confirm it. Look in your Sent folder before sending again.");
  if (after?.status !== "sent") refuse(after?.error ?? "The email wasn't sent. Try again.");
  return after!;
}

export async function scheduleSend(userId: string, applicationId: string, at: Date, now = new Date(), mayWork = false) {
  if (at.getTime() < now.getTime() + 60_000) refuse("Choose a time later than now.");
  if (at.getTime() > now.getTime() + MAX_AHEAD_DAYS * 86_400_000) refuse(`Choose a time within ${MAX_AHEAD_DAYS} days.`);
  const item = await enqueue(userId, applicationId, false, at, now, mayWork);
  await logActivity(userId, "scheduled", `${item.title} at ${item.company}, to ${item.to}`);
  return item;
}
