/** Auto Apply controls for one person, and the admin's limits and queue. */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { mergeContent, resumeSections, type Application } from "@shared/applications";
import type { LeftOut, LeftReason, QueueItem } from "@shared/automation";
import { getStore } from "../store";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { resumeHasRealContent } from "../contentValidation";
import * as db from "../db";
import { connectionStatus } from "../gmail/connection";
import { getProfile } from "../jobs/profile";
import { readIndex } from "../jobs/jobIndex";
import { ApplicationError, getApplication, patchApplication } from "../applications/store";
import { remakeUnsent } from "../applications/useCv";
import { aiBudgetSpent } from "../usageTracker";
import { getRule, patchRule, planAllows } from "./access";
import { workRestriction } from "@shared/workRules";
import { forgetContact, rememberContact } from "./contacts";
import { previewFollowUp, sendFollowUpEmail } from "./followUp";
import { itemsFor, listingFor, recipientFor, scheduleSend, sendNow } from "./manual";
import { findCandidates, reviewJobs } from "./match";
import { savePick } from "./picks";
import { getItem, listByStatus, listItems, logActivity, moveItem, QUEUE, recentActivity } from "./queue";
import { sendReport, withoutAddresses } from "./report";
import { cancelItem, setDelivery } from "./send";
import { getSettings, saveSettings } from "./settings";
import { freeSlot, replan, reschedule } from "./schedule";
import { NEEDS_PASS, sendAllowance } from "./sendCredits";
import { companyDomain, siteOf } from "@shared/brand";
import type { HiringPost } from "@shared/hiring";
import type { IndexEntry } from "../jobs/jobIndex";
import { listPosts } from "../hiring/posts";
import { isTimezone } from "./time";
import { emailsPerDay, usage } from "./usage";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:30.");
const rulesInput = z
  .object({
    resumeId: z.string().min(1, "Choose a CV.").max(64),
    dailyLimit: z.number().int().min(1).max(100),
    weeklyLimit: z.number().int().min(1).max(500),
    monthlyLimit: z.number().int().min(1).max(1000).optional(),
    startTime: time,
    endTime: time,
    timezone: z.string().max(60).refine(isTimezone, "That time zone isn't known."),
    safeMode: z.boolean(),
    weekdaysOnly: z.boolean().optional(),
  })
  .refine(r => r.startTime < r.endTime, { message: "The sending hours must end after they start.", path: ["endTime"] });

const itemId = z.object({ id: z.string().min(10).max(200) });
const applicationRef = z.object({ applicationId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/) });

/** Turns expected failures into the matching tRPC error. */
async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApplicationError) throw new TRPCError({ code: error.code, message: error.message });
    throw error;
  }
}

const fail = (message: string): never => {
  throw new TRPCError({ code: "PRECONDITION_FAILED", message });
};

async function ownItem(userId: string, id: string): Promise<QueueItem> {
  const item = await getItem(id);
  if (!item || item.userId !== userId) throw new TRPCError({ code: "NOT_FOUND", message: "Not found." });
  return item;
}

/** How many were left out for each reason, most first. */
function reasonCounts(leftOut: LeftOut[]) {
  const counts = new Map<LeftReason, number>();
  for (const { reason } of leftOut) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return Array.from(counts, ([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
}

/** The one value, such as a city, that would let the most left-out jobs in. */
function mostWanted(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const [best] = Array.from(counts).sort((a, b) => b[1] - a[1]);
  return best ?? null;
}
const cityToAdd = (leftOut: LeftOut[]) => {
  const best = mostWanted(leftOut.flatMap(job => job.wouldFit ?? []));
  return best && { city: best[0], count: best[1] };
};
const roleToAdd = (leftOut: LeftOut[]) => {
  const best = mostWanted(leftOut.flatMap(job => job.wouldRole ?? []));
  return best && { role: best[0], count: best[1] };
};

/** Whose logo to show for a job, and which job site it came from. */
function brander(entries: IndexEntry[], posts: HiringPost[]) {
  const byId = new Map(entries.map(e => [e.id, e]));
  const links = new Map(posts.map(p => [p.id, p]));
  return (from: { jobId: string | null; postId: string | null; company: string; email?: string | null; url?: string | null }) => {
    const entry = from.jobId ? byId.get(from.jobId) : undefined;
    const post = from.postId ? links.get(from.postId) : undefined;
    return {
      location: entry?.location ?? post?.location ?? null,
      domain: companyDomain({ company: from.company, email: from.email, url: from.url ?? entry?.applyUrl }),
      site: from.postId ? siteOf(post?.sourceUrl) : siteOf(from.url ?? entry?.applyUrl, entry?.publisher),
    };
  };
}

/** Everything that must be true before anything can be sent on someone's behalf. */
async function readyToSend(userId: string, resumeId: string) {
  const settings = await getSettings();
  if (!settings.enabled) fail("Auto Apply is switched off right now.");
  if (!(await planAllows(userId, settings))) fail(NEEDS_PASS);
  if ((await connectionStatus(userId)).status !== "connected") fail("Connect Gmail first.");
  const resume = await db.getResume(resumeId);
  if (!resume || resume.userId !== userId || resume.deletedAt) fail("Choose a CV.");
  else if (!resumeHasRealContent(mergeContent(resumeSections(resume.content)))) fail("That CV is empty. Add to it first.");
  const profile = await getProfile(userId);
  if (profile.yearsExperience === null) fail("Add your years of experience to your career profile.");
  if (!profile.targetRoles.length && profile.skills.length < 2) {
    fail("Add the roles you want, or at least two skills, to your career profile.");
  }
}

/** Emails that came back in a week before sending stops. */
const MAX_BOUNCES = 2;

export const automationRouter = router({
  overview: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.user.id;
    const now = new Date();
    const [rule, settings, gmail, items, activity, index, posts] = await Promise.all([
      getRule(userId),
      getSettings(),
      connectionStatus(userId),
      listItems(userId),
      recentActivity(userId),
      readIndex(),
      listPosts(userId),
    ]);
    const [{ matched: candidates, leftOut }, allowed, plan] = await Promise.all([
      reviewJobs(userId, settings, now),
      planAllows(userId, settings),
      sendAllowance(userId, settings),
    ]);
    const brand = brander(index.entries, posts);
    const test = rule.safeMode || settings.forceSafeMode;
    const used = usage(items.filter(i => i.test === test), now, rule.timezone);
    const count = (status: QueueItem["status"]) => items.filter(i => i.status === status).length;
    const { userId: _, lastPreparedAt, id: __, ...rules } = rule;
    return {
      rule: rules,
      lastCheckedAt: lastPreparedAt,
      settings: {
        maxDailyLimit: settings.maxDailyLimit,
        maxWeeklyLimit: settings.maxWeeklyLimit,
        maxMonthlyLimit: settings.maxMonthlyLimit,
        delayMinutes: settings.delayMinutes,
        maxAgeDays: settings.maxAgeDays,
        forceSafeMode: settings.forceSafeMode,
      },
      allowed,
      gmail,
      aiSpent: await aiBudgetSpent(userId, allowed),
      review: {
        found: candidates.length + leftOut.length,
        suitable: candidates.length,
        /** Still waiting for a yes or a skip. */
        toPick: candidates.filter(c => !c.picked).length,
        leftOut: reasonCounts(leftOut),
        addCity: cityToAdd(leftOut),
        addRole: roleToAdd(leftOut),
      },
      counts: {
        discovered: index.entries.filter(e => !e.hidden).length,
        suitable: candidates.length,
        emailable: candidates.filter(c => c.to).length,
        cvs: items.length,
        scheduled: count("scheduled") + count("sending"),
        sent: count("sent"),
        asking: count("confirm"),
        failed: count("failed") + count("check"),
      },
      used: { today: used.today, week: used.week, month: used.month },
      /** What the pass still allows; null when it sets no limit. */
      plan: {
        perDay: Number.isFinite(plan.perDay) ? plan.perDay : null,
        left: Number.isFinite(plan.left) ? plan.left : null,
        /** Emails a day for now, while their Gmail is new to this. */
        warm: emailsPerDay(items, now),
      },
      items: items.slice(0, 50).map(item => ({ ...item, ...brand({ ...item, email: item.to }) })),
      // Suitable jobs that must be applied to on a website.
      byHand: candidates.filter(c => !c.to).slice(0, 10).map(c => ({ ...c, ...brand({ ...c, url: c.applyUrl }) })),
      activity,
    };
  }),

  /** The jobs behind the counts, for Find Jobs. */
  jobs: protectedProcedure.query(async ({ ctx }) => {
    const [{ matched, leftOut }, index, posts] = await Promise.all([reviewJobs(ctx.user.id, await getSettings(), new Date()), readIndex(), listPosts(ctx.user.id)]);
    const brand = brander(index.entries, posts);
    return { matched: matched.slice(0, 100).map(c => ({ ...c, ...brand({ ...c, email: c.to, url: c.applyUrl }) })), leftOut: leftOut.slice(0, 200), items: (await listItems(ctx.user.id)).slice(0, 100) };
  }),

  /** A yes or a skip from the job cards; `null` takes it back. Nothing is sent from here. */
  pick: protectedProcedure
    .input(z.object({ jobId: z.string().max(200).nullable(), postId: z.string().max(200).nullable(), yes: z.boolean().nullable() }))
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user.id;
      const job = (await findCandidates(userId, await getSettings(), new Date())).find(c => (input.jobId ? c.jobId === input.jobId : !!input.postId && c.postId === input.postId));
      if (!job) throw new TRPCError({ code: "NOT_FOUND", message: "That job isn't open any more." });
      // The card shows the address, so a yes there is the yes for it too.
      const entry = job.to ? (await readIndex()).entries.find(e => e.id === job.jobId && e.emailBasis === "contact") : undefined;
      const contact = entry && { company: entry.company, source: entry.source, email: job.to! };
      if (contact && input.yes) await rememberContact(userId, contact);
      if (contact && input.yes === null) await forgetContact(userId, contact);
      await savePick(userId, job, input.yes);
      // Written at the next check instead of waiting for its turn.
      if (input.yes && job.to && (await getRule(userId)).status === "active") await patchRule(userId, { lastPreparedAt: null });
      return { success: true };
    }),

  /** The person checked the roles and places read from their CV. */
  confirmProfile: protectedProcedure.mutation(async ({ ctx }) => {
    await patchRule(ctx.user.id, { confirmedAt: new Date().toISOString() });
    return { success: true };
  }),

  /** Gmail took it but it came back: don't use that address again without asking. */
  bounced: protectedProcedure.input(itemId).mutation(async ({ input, ctx }) => {
    const item = await ownItem(ctx.user.id, input.id);
    if (item.bouncedAt) return { success: true };
    const moved = await moveItem(input.id, ["sent"], { bouncedAt: new Date().toISOString() });
    if (!moved) fail("Only a sent email can bounce.");
    const entry = (await readIndex()).entries.find(e => e.id === item.jobId);
    if (entry) await forgetContact(ctx.user.id, { company: entry.company, source: entry.source, email: item.to });
    await setDelivery(moved!, "failed");
    if (!item.test) {
      await patchApplication(ctx.user.id, item.applicationId, app =>
        app.status === "applied" ? { status: "ready", appliedAt: null } : {}
      );
    }
    await logActivity(ctx.user.id, "bounced", `${item.title} at ${item.company}, to ${item.to}`);
    // Emails that keep coming back are what gets a Gmail account blocked.
    const week = Date.now() - 7 * 86_400_000;
    const back = (await listItems(ctx.user.id)).filter(i => !i.test && i.bouncedAt && Date.parse(i.bouncedAt) > week).length;
    if (back >= MAX_BOUNCES && (await getRule(ctx.user.id)).status === "active") {
      await patchRule(ctx.user.id, { status: "paused", note: `${back} emails came back this week, so Hexa paused to protect your Gmail. Start again when you're ready.` });
    }
    return { success: true };
  }),

  /** What the application page needs to offer the right way of sending. */
  forApplication: protectedProcedure.input(applicationRef).query(({ input, ctx }) =>
    run(async () => {
      const userId = ctx.user.id;
      const app = await getApplication(userId, input.applicationId);
      const settings = await getSettings();
      const [to, items, gmail, allowed, rule, listing] = await Promise.all([
        recipientFor(userId, app),
        itemsFor(userId, input.applicationId),
        connectionStatus(userId),
        planAllows(userId, settings),
        getRule(userId),
        listingFor(app),
      ]);
      return {
        to,
        contactOnly: listing?.emailBasis === "contact",
        workRule: workRestriction(app.job.description),
        gmail,
        allowed,
        paused: rule.status === "paused",
        testOnly: settings.forceSafeMode,
        items: items.map(({ userId: _, ...item }) => item),
      };
    })
  ),

  /** One application, now. `test` sends it to the person's own inbox. */
  send: protectedProcedure
    .input(applicationRef.extend({ test: z.boolean(), mayWork: z.boolean().optional() }))
    .mutation(({ input, ctx }) =>
      run(async () => {
        await sendNow(ctx.user.id, input.applicationId, input.test, new Date(), undefined, input.mayWork);
        return { success: true };
      })
    ),

  schedule: protectedProcedure
    .input(applicationRef.extend({ at: z.string().datetime(), mayWork: z.boolean().optional() }))
    .mutation(({ input, ctx }) =>
      run(async () => {
        await scheduleSend(ctx.user.id, input.applicationId, new Date(input.at), new Date(), input.mayWork);
        return { success: true };
      })
    ),

  /** Manual, human-confirmed follow-up preview (uses existing gmail.send scope only). */
  followUpPreview: protectedProcedure.input(applicationRef).query(({ input, ctx }) =>
    run(() => previewFollowUp(ctx.user.id, input.applicationId))
  ),

  /** Sends one edited follow-up email via connected Gmail; idempotency-locked against double-clicks. */
  sendFollowUp: protectedProcedure
    .input(
      applicationRef.extend({
        subject: z.string().trim().min(1).max(200),
        body: z.string().trim().min(1).max(4000),
        test: z.boolean().optional(),
      })
    )
    .mutation(({ input, ctx }) =>
      run(() => sendFollowUpEmail(ctx.user.id, input.applicationId, input))
    ),

  save: protectedProcedure.input(rulesInput).mutation(async ({ input, ctx }) => {
    const settings = await getSettings();
    const rule = await getRule(ctx.user.id);
    // Writing to employers is a bigger permission than testing: it is asked for afresh.
    const goingLive = rule.safeMode && !input.safeMode && rule.status !== "off";
    await patchRule(ctx.user.id, {
      ...input,
      dailyLimit: Math.min(input.dailyLimit, settings.maxDailyLimit),
      weeklyLimit: Math.min(input.weeklyLimit, settings.maxWeeklyLimit),
      monthlyLimit: Math.min(input.monthlyLimit ?? rule.monthlyLimit, settings.maxMonthlyLimit),
      ...(goingLive && { status: "off", consentAt: null, note: "Activate again to send to employers." }),
    });
    const next = await getRule(ctx.user.id);
    if (rule.resumeId && next.resumeId !== rule.resumeId) {
      await patchRule(ctx.user.id, { cvAskedAt: new Date().toISOString() });
      await remakeUnsent(ctx.user.id, next.resumeId);
    }
    const replanned = (["startTime", "endTime", "timezone", "dailyLimit", "weekdaysOnly"] as const).some(key => next[key] !== rule[key]);
    if (replanned && !goingLive) await replan(next, settings, new Date());
    return { success: true, needsActivation: goingLive };
  }),

  /** The person's explicit authorisation: nothing is sent without this. */
  activate: protectedProcedure.input(z.object({ consent: z.literal(true) })).mutation(async ({ ctx }) => {
    const rule = await getRule(ctx.user.id);
    await readyToSend(ctx.user.id, rule.resumeId);
    await patchRule(ctx.user.id, { status: "active", consentAt: new Date().toISOString(), note: null, lastPreparedAt: null, quietDay: null });
    await logActivity(ctx.user.id, "activated", rule.safeMode ? "Test mode: emails go to you" : "Emails go to employers");
    return { success: true };
  }),

  /** From tests to employers, with a fresh yes. A waiting test never becomes a real email. */
  goLive: protectedProcedure.input(z.object({ consent: z.literal(true) })).mutation(async ({ ctx }) => {
    const userId = ctx.user.id;
    const rule = await getRule(userId);
    if (rule.status === "off") fail("Set up Auto Apply first.");
    if ((await getSettings()).forceSafeMode) fail("Emails to employers are paused for now.");
    if (!rule.safeMode) return { success: true };
    await readyToSend(userId, rule.resumeId);
    for (const item of await listItems(userId)) {
      if (item.test && !item.manual && item.status === "scheduled") await cancelItem(item, "You moved from tests to employers.");
    }
    await patchRule(userId, { safeMode: false, status: "active", consentAt: new Date().toISOString(), note: null, lastPreparedAt: null, quietDay: null });
    await logActivity(userId, "activated", "Emails go to employers");
    return { success: true };
  }),

  pause: protectedProcedure.mutation(async ({ ctx }) => {
    if ((await getRule(ctx.user.id)).status === "active") {
      await patchRule(ctx.user.id, { status: "paused", note: "You paused it." });
      await logActivity(ctx.user.id, "paused", "Nothing sends until you resume.");
    }
    return { success: true };
  }),

  resume: protectedProcedure.mutation(async ({ ctx }) => {
    const rule = await getRule(ctx.user.id);
    // Also clears a problem while it is on, so the next run tries again straight away.
    if (rule.status === "off" || !rule.consentAt) fail("Activate Auto Apply first.");
    await readyToSend(ctx.user.id, rule.resumeId);
    await patchRule(ctx.user.id, { status: "active", note: null, lastPreparedAt: null, quietDay: null });
    await logActivity(ctx.user.id, "resumed", "Sending is on again.");
    return { success: true };
  }),

  /** Ends the authorisation and cancels everything waiting. */
  stop: protectedProcedure.mutation(async ({ ctx }) => {
    await patchRule(ctx.user.id, { status: "off", consentAt: null, note: null });
    let cancelled = 0;
    for (const item of await listItems(ctx.user.id)) {
      if (["confirm", "scheduled"].includes(item.status) && (await cancelItem(item, "You stopped Auto Apply.", { byPerson: true }))) cancelled++;
    }
    await logActivity(ctx.user.id, "stopped", `${cancelled} waiting emails cancelled.`);
    return { cancelled };
  }),

  /** The one-time yes for an address a listing only names. It is remembered. */
  confirm: protectedProcedure.input(itemId).mutation(async ({ input, ctx }) => {
    const item = await ownItem(ctx.user.id, input.id);
    const entry = (await readIndex()).entries.find(e => e.id === item.jobId);
    if (item.status !== "confirm") fail("That email isn't waiting for your yes.");
    if (!entry || entry.hidden || entry.applyEmail !== item.to) fail("The listing changed, so it can't be sent.");
    await rememberContact(ctx.user.id, { company: entry!.company, source: entry!.source, email: item.to });
    const rule = await getRule(ctx.user.id);
    const moved = await moveItem(input.id, ["confirm"], {
      status: "scheduled",
      scheduledAt: await freeSlot(rule, await getSettings(), item, new Date()),
    });
    if (moved) {
      await setDelivery(moved, "scheduled");
      await logActivity(ctx.user.id, "scheduled", `${moved.title} at ${moved.company}, to ${moved.to}`);
    }
    return { success: true };
  }),

  cancel: protectedProcedure.input(itemId).mutation(async ({ input, ctx }) => {
    const item = await ownItem(ctx.user.id, input.id);
    if (!(await cancelItem(item, "You cancelled it.", { byPerson: true }))) fail("It is too late to cancel that one.");
    return { success: true };
  }),

  /** Moves one waiting email to another time. */
  reschedule: protectedProcedure.input(itemId.extend({ at: z.string().datetime() })).mutation(({ input, ctx }) =>
    run(async () => {
      const item = await ownItem(ctx.user.id, input.id);
      const { scheduledAt } = await reschedule(item, await getRule(ctx.user.id), new Date(input.at), new Date());
      return { scheduledAt };
    })
  ),

  /** For an email Gmail did not take. Goes back in the queue. */
  retry: protectedProcedure.input(itemId).mutation(async ({ input, ctx }) => {
    const item = await ownItem(ctx.user.id, input.id);
    const rule = await getRule(ctx.user.id);
    const moved = await moveItem(input.id, ["failed"], {
      status: "scheduled",
      attempts: 0,
      error: null,
      scheduledAt: await freeSlot(rule, await getSettings(), item, new Date()),
    });
    if (!moved) fail("Only a failed email can be tried again.");
    else await setDelivery(moved, "scheduled");
    return { success: true };
  }),

  /** When it is unclear whether an email went, the person looks and says. */
  resolve: protectedProcedure.input(itemId.extend({ sent: z.boolean() })).mutation(async ({ input, ctx }) => {
    const item = await ownItem(ctx.user.id, input.id);
    const rule = await getRule(ctx.user.id);
    const now = new Date();
    const moved = await moveItem(
      input.id,
      ["check"],
      input.sent
        ? { status: "sent", sentAt: now.toISOString(), error: null }
        : { status: "scheduled", attempts: 0, error: null, scheduledAt: await freeSlot(rule, await getSettings(), item, now) }
    );
    if (!moved) fail("That email doesn't need checking.");
    else await setDelivery(moved, moved.status === "sent" ? "sent" : "scheduled");
    await logActivity(ctx.user.id, "checked", input.sent ? "You found it in Sent." : "You asked to send it again.");
    return { success: true };
  }),

  admin: router({
    get: adminProcedure.query(async () => {
      const troubled = (await Promise.all((["failed", "check"] as const).map(listByStatus))).flat();
      const [emails, applications] = await Promise.all([
        getStore().list<QueueItem>(QUEUE, { orderBy: ["updatedAt", "desc"], limit: 30 }),
        getStore().list<Application & { userId: string }>("applications", { orderBy: ["createdAt", "desc"], limit: 30 }),
      ]);
      return {
        settings: await getSettings(),
        // Metadata only: no address, subject, message or CV leaves the server here.
        emails: emails.map(({ id, userId, company, title, status, test, sentAt, scheduledAt }) => ({
          id, userId, company, title, status, test, at: sentAt ?? scheduledAt,
        })),
        applications: applications.map(({ id, userId, job, status, createdAt }) => ({
          id, userId, company: job.company, title: job.title, status, createdAt,
        })),
        // Who and what, never the address or the message.
        problems: troubled
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .slice(0, 30)
          .map(({ id, userId, company, status, error, updatedAt }) => ({
            id, userId, company, status, error: error && withoutAddresses(error), updatedAt,
          })),
      };
    }),

    sends: adminProcedure
      .input(z.object({ days: z.number().int().min(1).max(31) }))
      .query(({ input }) => sendReport(input.days)),

    save: adminProcedure
      .input(
        z.object({
          enabled: z.boolean(),
          requirePaid: z.boolean(),
          forceSafeMode: z.boolean(),
          maxDailyLimit: z.number().int().min(1).max(50),
          maxWeeklyLimit: z.number().int().min(1).max(350),
          maxMonthlyLimit: z.number().int().min(1).max(1000),
          delayMinutes: z.number().int().min(0).max(24 * 60),
          maxAgeDays: z.number().int().min(1).max(90),
          emailInstructions: z.string().max(600),
        })
      )
      .mutation(async ({ input }) => {
        await saveSettings(input);
        return { success: true };
      }),
  }),
});
