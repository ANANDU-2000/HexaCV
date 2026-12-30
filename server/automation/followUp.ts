/**
 * Manual, human-confirmed follow-up email drafts sent via Gmail `gmail.send` only.
 * Zero `gmail.readonly`, zero CASA Tier 2 trigger, zero automatic unapproved blasts.
 */
import { ApplicationError, getApplication, patchApplication, type ApplicationRecord } from "../applications/store";
import { GmailError, type GmailDeps } from "../gmail/client";
import { connectionStatus, openSender } from "../gmail/connection";
import { planAllows } from "./access";
import { logActivity } from "./queue";
import { getSettings } from "./settings";

const LOCK_MS = 2 * 60_000;
const DAY_MS = 86_400_000;
const UNCONFIRMED = "We couldn't confirm your last follow-up. Check your Sent folder in Gmail before writing again.";
const RECOMMENDED_DAYS = 5;
const CLOSED_STATUSES = new Set(["replied", "interview", "offer", "rejected", "withdrawn"]);

export type FollowUpEligibility = {
  eligible: boolean;
  reason: string | null;
  to: string | null;
  daysSinceSent: number;
  recommended: boolean;
  followUpSentAt: string | null;
};

type ApplicationWithFollowUpLock = ApplicationRecord & {
  followUpSendingUntil?: number | null;
  /** Set just before a real send; stays if Gmail's answer never came. */
  followUpAttemptedAt?: string | null;
};

export function evaluateFollowUp(app: ApplicationRecord, now = new Date()): FollowUpEligibility {
  const base = {
    to: app.delivery && !app.delivery.test ? app.delivery.to : null,
    daysSinceSent: 0,
    recommended: false,
    followUpSentAt: app.followUpSentAt ?? null,
  };

  if (app.followUpSentAt) {
    return { ...base, eligible: false, reason: "Follow-up already sent." };
  }
  if ((app as ApplicationWithFollowUpLock).followUpAttemptedAt) {
    return { ...base, eligible: false, reason: UNCONFIRMED };
  }
  if (CLOSED_STATUSES.has(app.status)) {
    return { ...base, eligible: false, reason: "No follow-up needed once an employer has responded or the application is closed." };
  }
  if (!app.delivery || app.delivery.test || app.delivery.status !== "sent" || !app.delivery.to) {
    return { ...base, eligible: false, reason: "Follow-ups are available for applications already sent by email." };
  }

  const sentMs = Date.parse(app.delivery.at || app.appliedAt || app.updatedAt);
  const days = Number.isFinite(sentMs) ? Math.max(0, Math.floor((now.getTime() - sentMs) / DAY_MS)) : 0;

  return {
    eligible: true,
    reason: null,
    to: app.delivery.to,
    daysSinceSent: days,
    recommended: days >= RECOMMENDED_DAYS,
    followUpSentAt: null,
  };
}

function candidateName(app: ApplicationRecord): string {
  const header = app.sections.find(s => s.type === "header")?.content?.header;
  return header?.name?.trim() || "";
}

/** Honest, grounded single-paragraph follow-up using only facts on the application. */
export function buildFollowUpDraft(app: ApplicationRecord, now = new Date()): { subject: string; body: string } {
  const name = candidateName(app);
  const sentRaw = app.delivery?.at || app.appliedAt;
  const sentLabel =
    sentRaw && !Number.isNaN(Date.parse(sentRaw))
      ? new Date(sentRaw).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
      : null;

  const subject = app.email?.subject?.trim()
    ? `Re: ${app.email.subject.trim().replace(/^re:\s*/i, "")}`
    : `Following up: ${app.job.title} application`;

  const opening = sentLabel
    ? `I sent my application for the ${app.job.title} role at ${app.job.company} on ${sentLabel} and wanted to check in briefly.`
    : `I recently applied for the ${app.job.title} role at ${app.job.company} and wanted to check in briefly.`;

  const signOff = name ? `Best regards,\n${name}` : "Best regards,";
  const body = [
    "Hello Hiring Team,",
    "",
    opening,
    "",
    "I remain very interested in the role and would be glad to share any extra details or schedule a conversation whenever convenient. Thank you for your time.",
    "",
    signOff,
  ].join("\n");

  void now;
  return { subject: subject.slice(0, 200), body: body.slice(0, 4000) };
}

export async function previewFollowUp(userId: string, applicationId: string, now = new Date()) {
  const [app, gmail, settings] = await Promise.all([
    getApplication(userId, applicationId),
    connectionStatus(userId),
    getSettings(),
  ]);
  const status = evaluateFollowUp(app, now);
  const draft = buildFollowUpDraft(app, now);
  return {
    ...status,
    gmail,
    testOnly: settings.forceSafeMode,
    subject: draft.subject,
    body: draft.body,
  };
}

export async function sendFollowUpEmail(
  userId: string,
  applicationId: string,
  input: { subject: string; body: string; test?: boolean },
  now = new Date(),
  gmailDeps?: GmailDeps
): Promise<{ sentAt: string; to: string; test: boolean; messageId: string }> {
  const settings = await getSettings();
  const isTest = !!input.test || settings.forceSafeMode;
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject || !body) {
    throw new ApplicationError("PRECONDITION_FAILED", "Add both a subject and message before sending.");
  }

  // The same gates as sending the application itself.
  if (!settings.enabled) throw new ApplicationError("PRECONDITION_FAILED", "Sending is switched off right now.");
  if (!(await planAllows(userId, settings))) {
    throw new ApplicationError("PRECONDITION_FAILED", "Sending from HexaCV needs a Pro pass.");
  }

  // Acquire transactional lock so double-clicks cannot send two follow-ups.
  const locked = await patchApplication(userId, applicationId, current => {
    const lockUntil = (current as ApplicationWithFollowUpLock).followUpSendingUntil ?? 0;
    if (lockUntil > now.getTime()) {
      throw new ApplicationError("PRECONDITION_FAILED", "A follow-up email is already being sent.");
    }
    const check = evaluateFollowUp(current, now);
    if (!isTest && !check.eligible) {
      throw new ApplicationError("PRECONDITION_FAILED", check.reason ?? "This application is not eligible for a follow-up.");
    }
    return {
      followUpSendingUntil: now.getTime() + LOCK_MS,
      ...(!isTest && { followUpAttemptedAt: now.toISOString() }),
    } as Partial<ApplicationRecord>;
  });

  const release = (more: Partial<ApplicationWithFollowUpLock> = {}) =>
    patchApplication(userId, applicationId, () => ({ followUpSendingUntil: null, ...more }) as Partial<ApplicationRecord>);

  let to: string;
  let messageId: string;
  try {
    const sender = await openSender(userId, gmailDeps);
    const recipient = isTest ? sender.email : locked.delivery?.to;
    if (!recipient) throw new ApplicationError("PRECONDITION_FAILED", "No recipient email found for this application.");
    to = recipient;
    ({ messageId } = await sender.send({ to, subject, body }));
  } catch (error) {
    // Unclear: it may have gone, so the attempt stays on record and nothing is sent again.
    const unclear = error instanceof GmailError && error.kind === "unknown";
    await release(unclear || isTest ? {} : { followUpAttemptedAt: null }).catch(() => {});
    if (error instanceof GmailError) {
      throw new ApplicationError(
        error.kind === "auth" ? "PRECONDITION_FAILED" : "INTERNAL_SERVER_ERROR",
        unclear ? UNCONFIRMED : error.message
      );
    }
    throw error;
  }

  // Gmail has the email. Whatever breaks from here, this is not reported as a failure.
  const sentAt = now.toISOString();
  try {
    await release(isTest ? {} : { followUpSentAt: sentAt, followUpAttemptedAt: null });
  } catch (error) {
    console.error("[follow-up] sent, but not recorded:", (error as Error).message);
    await release().catch(() => {});
  }
  await logActivity(
    userId,
    isTest ? "follow_up_test" : "follow_up_sent",
    `${locked.job.title} at ${locked.job.company}, to ${to}`
  ).catch(error => console.error("[follow-up] not logged:", (error as Error).message));

  return { sentAt, to, test: isTest, messageId };
}
