/** Turns qualifying jobs into scheduled emails, each with its own CV. */
import type { AutomationSettings, QueueItem } from "@shared/automation";
import { applyChanges, type Application, type ApplicationEmail } from "@shared/applications";
import { composeEmail } from "../applications/email";
import { jobSkills } from "../applications/draft";
import { writeDraft } from "../applications/draftService";
import { ApplicationError, createApplication, getApplication, patchApplication } from "../applications/store";
import { PdfError, renderCvPdf } from "../cv/pdf";
import { getConnection } from "../gmail/connection";
import { getProfile } from "../jobs/profile";
import { getPost } from "../hiring/posts";
import { getJob } from "../jobs/search";
import { getRule, patchRule, planAllows, type RuleRecord } from "./access";
import { findCandidates, type Candidate } from "./match";
import { addItem, getItem, listItems, logActivity, queueId, recentAddresses } from "./queue";
import { nextSendTime } from "./time";
import { usage } from "./usage";

const PER_PERSON_PER_RUN = 2;

export type PrepareDeps = {
  draft(userId: string, applicationId: string): Promise<unknown>;
  compose(userId: string, app: Application, instructions: string): Promise<ApplicationEmail>;
};

export const livePrepare: PrepareDeps = {
  draft: (userId, id) => writeDraft(userId, id, []),
  compose: (userId, app, instructions) =>
    composeEmail(app, { instructions, useAi: true, opts: { userId, planTier: "paid" } }),
};

/** The CV as it would be attached right now. */
export const cvSections = (app: Application) => applyChanges(app.sections, app.changes, jobSkills(app));

/** Unanswered questions at once, so AI work isn't spent on ones nobody looks at. */
const MAX_ASKING = 3;

const APPLIED = ["applied", "replied", "interview", "offer", "rejected", "withdrawn"];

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
  /** Prepared and then left for the person's yes. */
  ask = false
): Promise<boolean> {
  const { userId } = rule;
  const id = queueId(userId, candidate.company, candidate.title, candidate.to!, test);
  if ((await getItem(id)) || !(await stillOpen(userId, candidate))) return false;

  const applicationId = await createApplication(
    userId,
    candidate.jobId ? { resumeId: rule.resumeId, jobId: candidate.jobId } : { resumeId: rule.resumeId, postId: candidate.postId! }
  );
  let app = await getApplication(userId, applicationId);
  if (!test && APPLIED.includes(app.status)) return false;
  if (!app.draftedAt) {
    await deps.draft(userId, applicationId);
    app = await getApplication(userId, applicationId);
  }
  // Fails here, before anything is queued, if the CV can't be printed.
  renderCvPdf(cvSections(app));
  const email = app.email ?? (await deps.compose(userId, app, settings.emailInstructions));

  const scheduledAt = nextSendTime(new Date(now.getTime() + settings.delayMinutes * 60_000), rule).toISOString();
  const stamp = now.toISOString();
  const added = await addItem({
    id,
    userId,
    jobId: candidate.jobId,
    postId: candidate.postId,
    applicationId,
    title: candidate.title,
    company: candidate.company,
    to: candidate.to!,
    test,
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
  return true;
}

/** Why nothing can be prepared for this person at all, or null. */
export async function blockedReason(rule: RuleRecord, settings: AutomationSettings): Promise<string | null> {
  if (!settings.enabled) return "Auto Apply is switched off for everyone right now.";
  if (!(await planAllows(rule.userId, settings))) return "Auto Apply needs a Pro pass.";
  if ((await getConnection(rule.userId))?.status !== "connected") return "Connect Gmail again.";
  if ((await getProfile(rule.userId)).yearsExperience === null) return "Add your years of experience to your profile.";
  return null;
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
  let room = Math.min(
    Math.min(rule.dailyLimit, settings.maxDailyLimit) - used.today - used.waiting,
    Math.min(rule.weeklyLimit, settings.maxWeeklyLimit) - used.week - used.waiting
  );
  const budget = Math.min(PER_PERSON_PER_RUN, limit);
  let asking = items.filter(i => i.status === "confirm").length;
  if (budget <= 0 || (room <= 0 && (test || asking >= MAX_ASKING))) {
    await stop(null);
    return 0;
  }

  const recently = recentAddresses(items, now);

  let added = 0;
  let note: string | null = null;
  for (const candidate of await findCandidates(userId, settings, now)) {
    if (added >= budget) break;
    if (!candidate.to || recently.has(candidate.to.toLowerCase())) continue;
    // A test only reaches the person, so there is nothing to confirm.
    const ask = !test && !!candidate.confirm;
    if (ask ? asking >= MAX_ASKING : room <= 0) continue;
    try {
      if (await prepareOne(rule, settings, candidate, test, now, deps, ask)) {
        added++;
        if (ask) asking++;
        else room--;
        recently.add(candidate.to.toLowerCase());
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
