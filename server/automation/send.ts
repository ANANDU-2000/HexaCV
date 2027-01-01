/** Sends what is due, after checking again that it still should go. */
import type { AutomationSettings, QueueItem } from "@shared/automation";
import { workRestriction } from "@shared/workRules";
import { isConfirmed } from "./contacts";
import { ApplicationError, cvChanged, cvFor, getApplication, patchApplication, type ApplicationRecord } from "../applications/store";
import { PdfError, cvFileName, renderCvPdf } from "../cv/pdf";
import { GmailError, type GmailDeps } from "../gmail/client";
import { openSender } from "../gmail/connection";
import { getPost } from "../hiring/posts";
import { getProfile } from "../jobs/profile";
import { publicSummary } from "../jobs/search";
import { readIndex } from "../jobs/jobIndex";
import { getStore } from "../store";
import { getRule, patchRule, planAllows, type RuleRecord } from "./access";
import { deadlinePassed, postAsJob, qualifies } from "./match";
import { cvProblem, cvSections } from "./prepare";
import { listByStatus, listItems, logActivity, moveItem, recentAddresses, removeItem, roleKey } from "./queue";
import { inWindow, localParts, nextSendTime } from "./time";
import { emailsPerDay, usage } from "./usage";
import { NEEDS_PASS, NO_SENDS_LEFT, chargeSend, sendAllowance } from "./sendCredits";

const MAX_ATTEMPTS = 3;
const RETRY_MINUTES = 15;
const PER_RUN = 20;
/** A send still marked "sending" after this was interrupted. */
const STALE_MS = 10 * 60_000;

const label = (item: QueueItem) => `${item.title} at ${item.company}`;

export async function setDelivery(item: QueueItem, status: "scheduled" | "sent" | "failed" | "cancelled" | "check", messageId: string | null = null) {
  try {
    await patchApplication(item.userId, item.applicationId, app => ({
      delivery: { status, to: item.to, test: item.test, at: new Date().toISOString(), messageId },
      ...(status === "sent" && !item.test && ["draft", "ready"].includes(app.status)
        ? { status: "applied", appliedAt: new Date().toISOString() }
        : {}),
    }));
  } catch (error) {
    if (!(error instanceof ApplicationError)) throw error;
  }
}

export const CV_CHANGED = "Your CV changed after this was written.";
const SAME_ADDRESS = "You already emailed that address in the last 30 days.";
/** Reasons that can pass, so the job may be prepared again. */
const PASSING = [CV_CHANGED, SAME_ADDRESS, "That address needs your yes first."];

export async function cancelItem(item: QueueItem, reason: string, more: Partial<QueueItem> = {}) {
  const moved = await moveItem(item.id, ["confirm", "scheduled", "failed", "check"], {
    status: "cancelled",
    error: reason,
    requeue: PASSING.includes(reason),
    ...more,
  });
  if (!moved) return false;
  await setDelivery(moved, "cancelled");
  await logActivity(item.userId, "cancelled", `${label(item)}: ${reason}`);
  return true;
}

/** Cancels everything of one person's that hasn't gone, so it can be prepared again. */
export async function cancelQueued(userId: string, reason: string): Promise<number> {
  let cancelled = 0;
  for (const item of await listItems(userId)) {
    if (["confirm", "scheduled"].includes(item.status) && (await cancelItem(item, reason, { requeue: true }))) cancelled++;
  }
  return cancelled;
}

/** Questions about jobs that have since closed or changed are withdrawn. */
export async function dropStale(now: Date): Promise<void> {
  for (const item of await listByStatus("confirm")) {
    const invalid = await noLongerValid(item, now, true);
    if (invalid) await cancelItem(item, invalid);
  }
}

/** Why this item should no longer be sent, or null. */
async function noLongerValid(item: QueueItem, now: Date, awaiting = false): Promise<string | null> {
  const profile = await getProfile(item.userId);
  if (item.jobId) {
    const entry = (await readIndex()).entries.find(e => e.id === item.jobId);
    if (!entry || entry.hidden) return "The job is no longer listed.";
    if (entry.applyEmail !== item.to) return "The listing no longer gives that address.";
    if (deadlinePassed(entry.closesAt ?? "", now)) return "The closing date has passed.";
    if (!awaiting && !item.manual && !item.test && entry.emailBasis === "contact") {
      const contact = { company: entry.company, source: entry.source, email: item.to };
      if (!(await isConfirmed(item.userId, contact))) return "That address needs your yes first.";
    }
    // Someone sending it themselves has already decided the job suits them.
    if (!item.manual && !qualifies(publicSummary(entry), profile, false)) return "It no longer matches your preferences.";
    if (item.manual && !item.test && !item.mayWork && entry.workRule) return "The listing now limits who may work there.";
  } else {
    const post = await getPost(item.userId, item.postId!);
    if (!post) return "You deleted the post.";
    if (post.email !== item.to) return "The post no longer has that address.";
    if (deadlinePassed(post.deadline, now)) return "The closing date has passed.";
    if (item.manual && !item.test && !item.mayWork && workRestriction(post.text)) return "The post limits who may work there.";
    if (!item.manual && !qualifies(postAsJob(post), profile, true)) return "It no longer matches your preferences.";
  }
  const app = await getStore().get<ApplicationRecord>("applications", item.applicationId);
  if (!app || app.userId !== item.userId) return "You deleted the application.";
  if (!item.test && !["draft", "ready"].includes(app.status)) return "You already applied or closed it.";
  // What the person sends themselves is what they looked at; Auto Apply checks again.
  if (item.manual) return null;
  if (await cvChanged(app, await cvFor(app, (await getRule(item.userId)).resumeId))) return CV_CHANGED;
  if (!item.test) {
    const gone = (await listItems(item.userId)).filter(
      i => i.id !== item.id && !i.test && ["sent", "sending", "check"].includes(i.status)
    );
    if (gone.some(i => roleKey(i) === roleKey(item))) return "You already applied to this role.";
    if (recentAddresses(gone, now).has(item.to.toLowerCase())) return SAME_ADDRESS;
  }
  return null;
}

/** Auto Apply sends only while active. What the person queued goes unless they paused. */
const held = (item: QueueItem, rule: RuleRecord) => (item.manual ? rule.status === "paused" : rule.status !== "active");

async function fail(item: QueueItem, reason: string) {
  if (await moveItem(item.id, ["scheduled"], { status: "failed", error: reason })) await setDelivery(item, "failed");
  return false;
}

/** `direct`: the person pressed Send just now, so nothing holds it back. */
export async function sendOne(
  item: QueueItem,
  rule: RuleRecord,
  settings: AutomationSettings,
  now: Date,
  gmail?: GmailDeps,
  direct = false
) {
  const postpone = (to: Date) => moveItem(item.id, ["scheduled"], { scheduledAt: to.toISOString() });

  if (!direct && held(item, rule)) return false;
  if (!direct && rule.quietDay === localParts(now, rule.timezone).day) {
    await postpone(nextSendTime(now, rule));
    return false;
  }
  if (item.manual) {
    if (!item.test && settings.forceSafeMode) return fail(item, "Emails to employers are paused for now.");
  } else if (item.test !== (rule.safeMode || settings.forceSafeMode)) {
    // A test never turns into a real send, or a real one into a test: queue it afresh.
    await removeItem(item.id);
    await logActivity(item.userId, "removed", `${label(item)}: safe mode changed`);
    return false;
  }
  if (!(await planAllows(item.userId, settings))) {
    if (item.manual) return fail(item, NEEDS_PASS);
    await patchRule(item.userId, { status: "paused", note: NEEDS_PASS });
    return false;
  }
  const invalid = await noLongerValid(item, now);
  if (invalid) {
    await cancelItem(item, invalid);
    return false;
  }
  if (!item.manual && !inWindow(now, rule)) {
    await postpone(nextSendTime(now, rule));
    return false;
  }
  // One send at a time per person, so two can't both take the last place under a limit.
  if (!(await holdSlot(item.userId))) return false;
  let ready: Awaited<ReturnType<typeof claim>>;
  try {
    ready = await claim(item, rule, settings, now);
  } finally {
    await getStore().delete("locks", slot(item.userId));
  }
  if (!ready) return false;
  const { app, email, pdf, claimed } = ready;

  return deliver(item, app, email, pdf, claimed, now, direct, gmail);
}

const slot = (userId: string) => `send_${userId}`;

async function holdSlot(userId: string): Promise<boolean> {
  return getStore().transaction(async tx => {
    const lock = await tx.get<{ until: number }>("locks", slot(userId));
    if (lock && lock.until > Date.now()) return false;
    tx.set("locks", slot(userId), { until: Date.now() + 60_000 });
    return true;
  });
}

export const tooSoon = (n: number) => `Gmail trusts a new sender slowly, so Hexa sends up to ${n} emails a day for now. Try again tomorrow.`;

/** Takes the item for sending, if the limits still have room for it. */
async function claim(item: QueueItem, rule: RuleRecord, settings: AutomationSettings, now: Date) {
  const postpone = (to: Date) => moveItem(item.id, ["scheduled"], { scheduledAt: to.toISOString() });
  const items = await listItems(item.userId);
  const used = usage(items.filter(i => i.test === item.test), now, rule.timezone);
  if (
    used.today >= Math.min(rule.dailyLimit, settings.maxDailyLimit) ||
    used.week >= Math.min(rule.weeklyLimit, settings.maxWeeklyLimit) ||
    used.month >= Math.min(rule.monthlyLimit, settings.maxMonthlyLimit)
  ) {
    await postpone(item.manual ? new Date(now.getTime() + 86_400_000) : nextSendTime(now, rule, localParts(now, rule.timezone).day));
    return null;
  }
  // The plan's own allowance. Tests reach only the person, so they don't count.
  if (!item.test) {
    const room = await sendAllowance(item.userId, settings, now);
    const warm = emailsPerDay(items, now);
    // One on its way isn't counted until Gmail accepts it, but its place is taken.
    if (room.left - items.filter(i => !i.test && i.status === "sending").length <= 0) {
      if (item.manual) {
        await moveItem(item.id, ["scheduled"], { status: "failed", error: NO_SENDS_LEFT });
        await setDelivery(item, "failed");
      } else {
        await patchRule(item.userId, { status: "paused", note: NO_SENDS_LEFT });
      }
      return null;
    }
    const planFull = used.today + room.other >= room.perDay;
    if (planFull || used.today >= warm) {
      if (item.manual) {
        await moveItem(item.id, ["scheduled"], { status: "failed", error: planFull ? `Your plan allows ${room.perDay} applications a day. Try again tomorrow.` : tooSoon(warm) });
        await setDelivery(item, "failed");
      } else {
        await postpone(nextSendTime(now, rule, localParts(now, rule.timezone).day));
      }
      return null;
    }
  }

  const app = await getApplication(item.userId, item.applicationId);
  // A test only reaches the person; a real one must not carry a sample CV.
  const problem = item.test ? null : cvProblem(app);
  if (problem) {
    await moveItem(item.id, ["scheduled"], { status: "failed", error: problem });
    await setDelivery(item, "failed");
    if (!item.manual) await patchRule(item.userId, { status: "paused", note: problem });
    return null;
  }
  let pdf: Buffer;
  try {
    pdf = renderCvPdf(cvSections(app), app.templateId);
  } catch (error) {
    if (!(error instanceof PdfError)) throw error;
    await moveItem(item.id, ["scheduled"], { status: "failed", error: error.message });
    await setDelivery(item, "failed");
    return null;
  }
  if (!app.email) {
    await cancelItem(item, "The email text is missing.");
    return null;
  }

  // Only one run can take an item from "scheduled" to "sending".
  const claimed = await moveItem(item.id, ["scheduled"], {
    status: "sending",
    claimedAt: now.toISOString(),
    attempts: item.attempts + 1,
  });
  return claimed && { app, email: app.email, pdf, claimed };
}

async function deliver(
  item: QueueItem,
  app: ApplicationRecord,
  email: NonNullable<ApplicationRecord["email"]>,
  pdf: Buffer,
  claimed: QueueItem,
  now: Date,
  direct: boolean,
  gmail?: GmailDeps
) {
  let messageId: string;
  try {
    const sender = await openSender(item.userId, gmail);
    ({ messageId } = await sender.send({
      to: item.test ? sender.email : item.to,
      subject: item.test ? `[Test, would go to ${item.to}] ${email.subject}` : email.subject,
      body: email.body,
      attachment: { name: cvFileName(cvSections(app), item.company), mimeType: "application/pdf", bytes: pdf },
    }));
  } catch (error) {
    const kind = error instanceof GmailError ? error.kind : "refused";
    const message = (error as Error).message.slice(0, 300);
    if (kind === "auth" && item.manual) {
      await moveItem(item.id, ["sending"], { status: "failed", error: message });
      await setDelivery(item, "failed");
    } else if (kind === "auth") {
      // Nothing was sent. Hold everything until Gmail is connected again.
      await moveItem(item.id, ["sending"], { status: "scheduled", claimedAt: null, attempts: item.attempts });
      await patchRule(item.userId, { status: "paused", note: message });
    } else if (kind === "retry" && !direct && claimed.attempts < MAX_ATTEMPTS) {
      const later = new Date(now.getTime() + RETRY_MINUTES * claimed.attempts * 60_000);
      await moveItem(item.id, ["sending"], { status: "scheduled", claimedAt: null, scheduledAt: later.toISOString(), error: message });
    } else {
      const status = kind === "unknown" ? "check" : "failed";
      await moveItem(item.id, ["sending"], { status, error: message });
      await setDelivery(item, status);
    }
    await logActivity(item.userId, "not sent", `${label(item)}: ${message}`);
    return false;
  }

  // Gmail has the email. Whatever breaks from here, it is never "failed": that
  // could be retried. An item left as "sending" later becomes "check".
  const record = [
    () => moveItem(item.id, ["sending"], { status: "sent", sentAt: now.toISOString(), messageId, error: null }),
    // Gmail accepted it: only now does it use one of the plan's sends.
    () => chargeSend(item, messageId ?? null, now),
    () => setDelivery(item, "sent", messageId),
    () => logActivity(item.userId, "sent", `${label(item)}${item.test ? " (test, to yourself)" : `, to ${item.to}`}`),
  ];
  for (const step of record) {
    try {
      await step();
    } catch (error) {
      console.error("[automation] sent, but not fully recorded:", (error as Error).message);
    }
  }
  return true;
}

/** A run that died mid-send leaves it unknown whether the email went. Never resend it unasked. */
export async function recoverStale(now: Date) {
  for (const item of await listByStatus("sending")) {
    if (now.getTime() - Date.parse(item.claimedAt ?? item.updatedAt) < STALE_MS) continue;
    const moved = await moveItem(item.id, ["sending"], { status: "check", error: "Sending was interrupted." });
    if (moved) await setDelivery(moved, "check");
  }
}

export async function sendDue(settings: AutomationSettings, now: Date, gmail?: GmailDeps) {
  if (!settings.enabled) return 0;
  const due = (await listByStatus("scheduled"))
    .filter(i => Date.parse(i.scheduledAt) <= now.getTime())
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const served = new Set<string>();
  let sent = 0;
  for (const item of due) {
    if (served.size >= PER_RUN) break;
    // One email per person per run, so messages go out spaced apart.
    if (served.has(item.userId)) continue;
    const rule = await getRule(item.userId);
    if (held(item, rule)) continue;
    served.add(item.userId);
    try {
      if (await sendOne(item, rule, settings, now, gmail)) sent++;
    } catch (error) {
      console.error("[automation] send failed:", (error as Error).message);
    }
  }
  return sent;
}
