/** Turns qualifying jobs into scheduled emails, each with its own CV. */
import type { AutomationSettings, QueueItem } from "@shared/automation";
import { applyChanges, isSampleCv, MAX_DRAFTS, type Application, type ApplicationEmail, mergeContent } from "@shared/applications";
import { asksOwnDetails } from "@shared/applyAsks";
import { composeEmail } from "../applications/email";
import { getDetails } from "../applications/mainCv";
import { jobSkills } from "../applications/draft";
import { writeQuickDraft } from "../applications/quickDraft";
import {
  ApplicationError,
  createApplication,
  cvChanged,
  cvFor,
  getApplication,
  listApplications,
  patchApplication,
  refreshFromCv,
} from "../applications/store";
import { PdfError, renderCvPdf } from "../cv/pdf";
import { getConnection } from "../gmail/connection";
import { getProfile } from "../jobs/profile";
import { getPost } from "../hiring/posts";
import { AI_BUDGET_MESSAGE, aiBudgetSpent, aiStopReason } from "../usageTracker";
import { getJob } from "../jobs/search";
import { getSubscription, getUser } from "../db";
import { isEffectivelyPaid } from "../billing/plans";
import { getRule, patchRule, planAllows, type RuleRecord } from "./access";
import { APPLIED, findCandidates, type Candidate } from "./match";
import { addItem, getItem, listItems, logActivity, queueId, recentAddresses, reusable, roleKey, rolesTaken } from "./queue";
import { dayLimit, takenTimes } from "./schedule";
import { nextFreeSlot } from "./time";
import { picksOf } from "./picks";
import { emailsPerDay, usage } from "./usage";
import { NEEDS_PASS, NO_SENDS_LEFT, sendAllowance } from "./sendCredits";

const PER_PERSON_PER_RUN = 3;

export type PrepareDeps = {
  draft(userId: string, applicationId: string): Promise<unknown>;
  compose(userId: string, app: Application, instructions: string): Promise<ApplicationEmail>;
};

export const livePrepare: PrepareDeps = {
  // Auto Apply is paid for in sends, used only when Gmail accepts an email, not in credits.
  draft: writeQuickDraft,
  compose: async (userId, app, instructions) =>
    composeEmail(app, { instructions, useAi: true, orFail: true, details: await getDetails(userId), opts: { userId, planTier: "paid", applicationId: app.id } }),
};

/** The CV as it would be attached right now. */
export const cvSections = (app: Application) => applyChanges(app.sections, app.changes, jobSkills(app));

/** Why this CV must not reach an employer, if it mustn't. */
export function cvProblem(app: Application): string | null {
  const sections = cvSections(app);
  const header = mergeContent(sections).header;
  const name = header?.name?.trim() ?? "";
  const email = header?.email?.trim() ?? "";
  if (!name || !email) return "Your CV has no name or email. Add both in My CV, then start this application again.";
  if (isSampleCv(sections)) {
    return "This is a sample CV, not yours. Add your own in My CV, then start this application again.";
  }
  return null;
}

/** Unanswered questions at once, so AI work isn't spent on ones nobody looks at. */
const MAX_ASKING = 3;

async function stillOpen(userId: string, c: Candidate): Promise<boolean> {
  return c.jobId ? (await getJob(c.jobId))?.status === "open" : !!(await getPost(userId, c.postId!));
}

async function prepareOne(
  rule: RuleRecord,
  settings: AutomationSettings,
  candidate: Candidate,
  test: boolean,
  now: Date,
  deps: PrepareDeps,
  /** The time this email gets, given what else is waiting. */
  slot: () => Date,
  /** Prepared and then left for the person's yes. */
  ask = false,
  /** Room for another question. */
  canAsk = true
): Promise<false | "scheduled" | "asked"> {
  const { userId } = rule;
  const id = queueId(userId, candidate.company, candidate.title, candidate.to!, test);
  const existing = await getItem(id);
  if ((existing && !reusable(existing)) || !(await stillOpen(userId, candidate))) return false;

  const applicationId = await createApplication(
    userId,
    candidate.jobId ? { resumeId: rule.resumeId, jobId: candidate.jobId } : { resumeId: rule.resumeId, postId: candidate.postId! }
  );
  let app = await getApplication(userId, applicationId);
  if (!test && APPLIED.includes(app.status)) return false;
  // Salary or notice period asked for: never sent on its own, unless they have written the email.
  const details = !test && !app.email?.edited && asksOwnDetails(app.job.description);
  // A post of their own is sent by hand instead.
  if (details && (!candidate.jobId || !canAsk)) return false;
  ask ||= details;
  // Written from an older CV: write it again, unless the person has made the email their own.
  const cv = await cvFor(app, rule.resumeId);
  if (await cvChanged(app, cv)) {
    if (app.email?.edited || app.draftCount >= MAX_DRAFTS) return false;
    app = await refreshFromCv(userId, applicationId, cv);
  }
  if (!app.draftedAt) {
    await deps.draft(userId, applicationId);
    app = await getApplication(userId, applicationId);
  }
  // Fails here, before anything is queued, if the CV can't be printed.
  renderCvPdf(cvSections(app), app.templateId);
  const email = app.email ?? (await deps.compose(userId, app, settings.emailInstructions));

  const scheduledAt = slot().toISOString();
  const stamp = now.toISOString();
  const added = await addItem({
    id,
    userId,
    jobId: candidate.jobId,
    postId: candidate.postId,
    applicationId,
    ...(details && { askFor: "details" as const }),
    title: candidate.title,
    company: candidate.company,
    to: candidate.to!,
    test,
    why: candidate.reasons.slice(0, 3),
    quote: candidate.note ?? null,
    status: ask ? "confirm" : "scheduled",
    scheduledAt,
    claimedAt: null,
    sentAt: null,
    attempts: 0,
    messageId: null,
    error: null,
    createdAt: stamp,
    updatedAt: stamp,
  } satisfies QueueItem);
  if (!added) return false;
  await patchApplication(userId, applicationId, () => ({
    email,
    ...(!ask && { delivery: { status: "scheduled", to: candidate.to!, test, at: scheduledAt, messageId: null } }),
    ...(app.status === "draft" && { status: "ready" }),
  }));
  await logActivity(userId, ask ? "confirm" : "scheduled", `${candidate.title} at ${candidate.company}, to ${candidate.to}`);
  return ask ? "asked" : "scheduled";
}

/** Why nothing can be prepared for this person at all, or null. */
export async function blockedReason(rule: RuleRecord, settings: AutomationSettings): Promise<string | null> {
  if (!settings.enabled) return "Auto Apply is switched off for everyone right now.";
  if (!(await planAllows(rule.userId, settings))) return NEEDS_PASS;
  if ((await getConnection(rule.userId))?.status !== "connected") return "Connect Gmail again.";
  if ((await getProfile(rule.userId)).yearsExperience === null) return "Add your years of experience to your profile.";
  // Drafts run on the person's own plan, so the same plan decides here.
  const user = await getUser(rule.userId);
  const paid = user?.role === "admin" || isEffectivelyPaid(await getSubscription(rule.userId));
  if (await aiBudgetSpent(rule.userId, paid)) return AI_BUDGET_MESSAGE;
  return aiStopReason(rule.userId, paid);
}

export async function prepareFor(userId: string, settings: AutomationSettings, now: Date, deps: PrepareDeps, limit: number) {
  const rule = await getRule(userId);
  const stop = async (note: string | null) => {
    await patchRule(userId, { note, lastPreparedAt: now.toISOString() });
  };
  const blocked = await blockedReason(rule, settings);
  if (blocked) {
    await stop(blocked);
    return 0;
  }

  const test = rule.safeMode || settings.forceSafeMode;
  const items = (await listItems(userId)).filter(i => i.test === test);
  const used = usage(items, now, rule.timezone);
  const monthly = Math.min(rule.monthlyLimit, settings.maxMonthlyLimit);
  const monthLeft = monthly - used.month - used.waiting;
  let room = Math.min(
    Math.min(rule.dailyLimit, settings.maxDailyLimit) - used.today - used.waiting,
    Math.min(rule.weeklyLimit, settings.maxWeeklyLimit) - used.week - used.waiting,
    monthLeft
  );
  let monthNote = monthLeft <= 0 ? `You've reached the ${monthly} emails allowed in 30 days.` : null;
  if (!test) {
    // Prepare no more than the plan can still send, so AI isn't spent on emails that can't go.
    const plan = await sendAllowance(userId, settings, now);
    const planLeft = plan.left - used.waiting;
    room = Math.min(room, planLeft, plan.perDay - plan.other - used.today - used.waiting, emailsPerDay(items, now) - used.today - used.waiting);
    if (plan.left <= 0) monthNote = NO_SENDS_LEFT;
  }
  const budget = Math.min(PER_PERSON_PER_RUN, limit);
  let asking = items.filter(i => i.status === "confirm").length;
  if (budget <= 0 || (room <= 0 && (test || asking >= MAX_ASKING))) {
    await stop(monthNote);
    return 0;
  }

  const recently = recentAddresses(items, now);
  // One application per role, across sources, including ones made on a website.
  const taken = rolesTaken(items);
  if (!test) {
    for (const app of await listApplications(userId)) if (APPLIED.includes(app.status)) taken.add(roleKey(app));
  }

  const times = takenTimes(items, test);
  const perDay = Math.max(1, await dayLimit(rule, settings, test, now));
  const slot = () => nextFreeSlot(new Date(now.getTime() + settings.delayMinutes * 60_000), rule, times, perDay);

  let added = 0;
  let note = monthNote;
  // What they said yes to goes first; what they skipped is left alone.
  const picks = await picksOf(userId);
  const first = (c: Candidate) => Number(!picks.get(roleKey(c)));
  const candidates = (await findCandidates(userId, settings, now)).filter(c => picks.get(roleKey(c)) !== false).sort((a, b) => first(a) - first(b));
  for (const candidate of candidates) {
    if (added >= budget) break;
    if (!candidate.to || recently.has(candidate.to.toLowerCase()) || taken.has(roleKey(candidate))) continue;
    // A test only reaches the person, so there is nothing to confirm.
    const ask = !test && !!candidate.confirm;
    if (ask ? asking >= MAX_ASKING : room <= 0) continue;
    try {
      const outcome = await prepareOne(rule, settings, candidate, test, now, deps, slot, ask, asking < MAX_ASKING);
      if (outcome) {
        added++;
        if (outcome === "asked") asking++;
        else {
          room--;
          times.push(slot());
        }
        recently.add(candidate.to.toLowerCase());
        taken.add(roleKey(candidate));
      }
    } catch (error) {
      if (!(error instanceof ApplicationError || error instanceof PdfError)) throw error;
      // The same problem would stop the next job too: say what it is and wait.
      note = `${candidate.company}: ${error.message}`;
      break;
    }
  }
  await stop(note);
  return added;
}
