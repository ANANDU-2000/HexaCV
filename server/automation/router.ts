/** Auto Apply controls for one person, and the admin's limits and queue. */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { mergeContent, resumeSections, type Application } from "@shared/applications";
import type { QueueItem } from "@shared/automation";
import { getStore } from "../store";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { resumeHasRealContent } from "../contentValidation";
import * as db from "../db";
import { connectionStatus } from "../gmail/connection";
import { getProfile } from "../jobs/profile";
import { readIndex } from "../jobs/jobIndex";
import { ApplicationError, getApplication } from "../applications/store";
import { getRule, patchRule, planAllows } from "./access";
import { workRestriction } from "@shared/workRules";
import { rememberContact } from "./contacts";
import { itemsFor, listingFor, recipientFor, scheduleSend, sendNow } from "./manual";
import { findCandidates } from "./match";
import { getItem, listByStatus, listItems, logActivity, moveItem, QUEUE, recentActivity } from "./queue";
import { cancelItem, setDelivery } from "./send";
import { getSettings, saveSettings } from "./settings";
import { isTimezone, nextSendTime } from "./time";
import { usage } from "./usage";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:30.");
const rulesInput = z
  .object({
    resumeId: z.string().min(1, "Choose a CV.").max(64),
    dailyLimit: z.number().int().min(1).max(100),
    weeklyLimit: z.number().int().min(1).max(500),
    startTime: time,
    endTime: time,
    timezone: z.string().max(60).refine(isTimezone, "That time zone isn't known."),
    safeMode: z.boolean(),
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

/** Everything that must be true before anything can be sent on someone's behalf. */
async function readyToSend(userId: string, resumeId: string) {
  const settings = await getSettings();
  if (!settings.enabled) fail("Auto Apply is switched off right now.");
  if (!(await planAllows(userId, settings))) fail("Auto Apply needs a Pro pass.");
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

export const automationRouter = router({
  overview: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.user.id;
    const now = new Date();
    const [rule, settings, gmail, items, activity, index] = await Promise.all([
      getRule(userId),
      getSettings(),
      connectionStatus(userId),
      listItems(userId),
      recentActivity(userId),
      readIndex(),
    ]);
    const candidates = await findCandidates(userId, settings, now);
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
      allowed: await planAllows(userId, settings),
      gmail,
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
      items: items.slice(0, 50),
      // Suitable jobs that must be applied to on a website.
      byHand: candidates.filter(c => !c.to).slice(0, 10),
      activity,
    };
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

  save: protectedProcedure.input(rulesInput).mutation(async ({ input, ctx }) => {
    const settings = await getSettings();
    const rule = await getRule(ctx.user.id);
    // Writing to employers is a bigger permission than testing: it is asked for afresh.
    const goingLive = rule.safeMode && !input.safeMode && rule.status !== "off";
    await patchRule(ctx.user.id, {
      ...input,
      dailyLimit: Math.min(input.dailyLimit, settings.maxDailyLimit),
      weeklyLimit: Math.min(input.weeklyLimit, settings.maxWeeklyLimit),
      ...(goingLive && { status: "off", consentAt: null, note: "Activate again to send to employers." }),
    });
    return { success: true, needsActivation: goingLive };
  }),

  /** The person's explicit authorisation: nothing is sent without this. */
  activate: protectedProcedure.input(z.object({ consent: z.literal(true) })).mutation(async ({ ctx }) => {
    const rule = await getRule(ctx.user.id);
    await readyToSend(ctx.user.id, rule.resumeId);
    await patchRule(ctx.user.id, { status: "active", consentAt: new Date().toISOString(), note: null, lastPreparedAt: null });
    await logActivity(ctx.user.id, "activated", rule.safeMode ? "Test mode: emails go to you" : "Emails go to employers");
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
    if (rule.status !== "paused" || !rule.consentAt) fail("Activate Auto Apply first.");
    await readyToSend(ctx.user.id, rule.resumeId);
    await patchRule(ctx.user.id, { status: "active", note: null, lastPreparedAt: null });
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
      scheduledAt: nextSendTime(new Date(), rule).toISOString(),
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

  /** For an email Gmail did not take. Goes back in the queue. */
  retry: protectedProcedure.input(itemId).mutation(async ({ input, ctx }) => {
    await ownItem(ctx.user.id, input.id);
    const rule = await getRule(ctx.user.id);
    const moved = await moveItem(input.id, ["failed"], {
      status: "scheduled",
      attempts: 0,
      error: null,
      scheduledAt: nextSendTime(new Date(), rule).toISOString(),
    });
    if (!moved) fail("Only a failed email can be tried again.");
    else await setDelivery(moved, "scheduled");
    return { success: true };
  }),

  /** When it is unclear whether an email went, the person looks and says. */
  resolve: protectedProcedure.input(itemId.extend({ sent: z.boolean() })).mutation(async ({ input, ctx }) => {
    await ownItem(ctx.user.id, input.id);
    const rule = await getRule(ctx.user.id);
    const now = new Date();
    const moved = await moveItem(
      input.id,
      ["check"],
      input.sent
        ? { status: "sent", sentAt: now.toISOString(), error: null }
        : { status: "scheduled", attempts: 0, error: null, scheduledAt: nextSendTime(now, rule).toISOString() }
    );
    if (!moved) fail("That email doesn't need checking.");
    else await setDelivery(moved, moved.status === "sent" ? "sent" : "scheduled");
    await logActivity(ctx.user.id, "checked", input.sent ? "You found it in Sent." : "You asked to send it again.");
    return { success: true };
  }),

  admin: router({
    get: adminProcedure.query(async () => {
      const waiting = await Promise.all((["scheduled", "sending", "sent", "failed", "check"] as const).map(listByStatus));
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
        counts: {
          scheduled: waiting[0].length + waiting[1].length,
          sent: waiting[2].length,
          failed: waiting[3].length,
          check: waiting[4].length,
        },
        // Who and what, never the address or the message.
        problems: [...waiting[3], ...waiting[4]]
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .slice(0, 30)
          .map(({ id, userId, company, status, error, updatedAt }) => ({ id, userId, company, status, error, updatedAt })),
      };
    }),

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
