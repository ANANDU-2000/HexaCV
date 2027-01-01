/** tRPC routes for job search, career profile and job source admin. */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { CITIES, EDUCATION_LEVELS, EMPLOYMENT_TYPES,
  STATES,
  type IndianState, JOB_SOURCE_TYPES, WORK_MODES } from "@shared/jobs";
import { canMatch, matchJob } from "@shared/matching";
import { hiringSnapshot } from "@shared/snapshot";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { writeAudit } from "../admin/audit";
import { isAiPaused } from "../apiKeyManager";
import { findApplicationForJob } from "../applications/store";
import { getUsage } from "../credits";
import * as db from "../db";
import { isEffectivelyPaid } from "../billing/plans";
import { explainMatch } from "./explain";
import { runIngestion } from "./ingest";
import { readIndex } from "./jobIndex";
import { getProfile, isSaved, listSavedJobs, saveJob, saveProfile, skillsFromLatestResume, unsaveJob } from "./profile";
import { isJSearchConfigured } from "./providers";
import { isBigBoard, isSearchSource } from "@shared/jobs";
import { listCompanies } from "./companies";
import { listForms } from "./formQuestions";
import { getJob, publicSummary, searchJobs } from "./search";
import {
  addSource,
  getJobSettings,
  listSources,
  removeSource,
  saveJobSettings,
  saveSource,
  searchRequestsThisMonth,
} from "./sources";
import { sourceHealth } from "./sourceHealth";

const jobId = z.string().regex(/^[a-f0-9]{32}$/);

export const jobsRouter = router({
  snapshot: publicProcedure.query(async () => {
    const index = await readIndex();
    const open = index.entries.filter(entry => !entry.hidden && !entry.country).map(publicSummary);
    return { fields: hiringSnapshot(open), updatedAt: index.builtAt };
  }),

  /** Every company with open jobs, and how an application reaches it. */
  companies: publicProcedure.query(() => listCompanies()),

  search: publicProcedure
    .input(
      z.object({
        q: z.string().max(100).optional(),
        place: z.enum(["india", "gulf"]).optional(),
        city: z.enum(CITIES).optional(),
        workMode: z.enum(WORK_MODES).optional(),
        earlyCareer: z.boolean().optional(),
        techOnly: z.boolean().optional(),
        maxYears: z.number().int().min(0).max(30).optional(),
        statesPay: z.boolean().optional(),
        postedWithinDays: z.number().int().min(1).max(90).optional(),
        suggested: z.boolean().optional(),
        sort: z.enum(["newest", "match"]).optional(),
        page: z.number().int().min(1).max(500).optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      const profile = ctx.user ? await getProfile(ctx.user.id) : null;
      return { ...(await searchJobs(input, profile)), hasProfile: canMatch(profile) };
    }),

  get: publicProcedure.input(z.object({ id: jobId })).query(async ({ input, ctx }) => {
    const job = await getJob(input.id);
    if (!job) throw new TRPCError({ code: "NOT_FOUND", message: "That job is no longer available." });
    const profile = ctx.user ? await getProfile(ctx.user.id) : null;
    return {
      job,
      match: canMatch(profile) ? matchJob(job, profile) : null,
      saved: ctx.user ? await isSaved(ctx.user.id, input.id) : false,
      applicationId: ctx.user ? await findApplicationForJob(ctx.user.id, input.id) : null,
    };
  }),

  save: protectedProcedure.input(z.object({ id: jobId })).mutation(async ({ input, ctx }) => {
    try {
      if (!(await saveJob(ctx.user.id, input.id))) {
        throw new TRPCError({ code: "NOT_FOUND", message: "That job is no longer available." });
      }
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: (error as Error).message });
    }
    return { saved: true };
  }),

  unsave: protectedProcedure.input(z.object({ id: jobId })).mutation(async ({ input, ctx }) => {
    await unsaveJob(ctx.user.id, input.id);
    return { saved: false };
  }),

  saved: protectedProcedure.query(({ ctx }) => listSavedJobs(ctx.user.id)),

  explain: protectedProcedure.input(z.object({ id: jobId })).mutation(async ({ input, ctx }) => {
    if (isAiPaused()) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "AI is temporarily unavailable. Try again shortly." });
    }
    if ((await getUsage(ctx.user.id)).remaining < 1) {
      throw new TRPCError({ code: "PAYMENT_REQUIRED", message: "You're out of credits. A Pro pass adds more." });
    }
    const job = await getJob(input.id);
    if (!job) throw new TRPCError({ code: "NOT_FOUND", message: "That job is no longer available." });
    const profile = await getProfile(ctx.user.id);
    if (!canMatch(profile)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Fill in your career profile first." });
    }
    const paid = isEffectivelyPaid(await db.getSubscription(ctx.user.id));
    try {
      const explanation = await explainMatch(job, profile, matchJob(job, profile), {
        userId: ctx.user.id,
        planTier: paid ? "paid" : "free",
      });
      return { explanation };
    } catch (error) {
      console.warn("[jobs] explanation failed:", (error as Error).message);
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Couldn't explain this match. Try again." });
    }
  }),
});

export const profileRouter = router({
  get: protectedProcedure.query(({ ctx }) => getProfile(ctx.user.id)),

  save: protectedProcedure
    .input(
      z.object({
        headline: z.string().max(120),
        skills: z.array(z.string().max(40)).max(60),
        yearsExperience: z.number().int().min(0).max(40).nullable(),
        cities: z.array(z.enum(CITIES)).max(CITIES.length),
        workModes: z.array(z.enum(WORK_MODES)).max(WORK_MODES.length),
        targetRoles: z.array(z.string().max(60)).max(5),
        education: z.enum(EDUCATION_LEVELS).default(""),
        employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).max(EMPLOYMENT_TYPES.length).default([]),
        states: z.array(z.enum(STATES as [IndianState, ...IndianState[]])).max(STATES.length).default([]),
        relocate: z.boolean().default(false),
        minSalaryLpa: z.number().min(0).max(500).nullable().default(null),
        excludedCompanies: z.array(z.string().max(80)).max(50).default([]),
      })
    )
    .mutation(({ input, ctx }) => saveProfile(ctx.user.id, input)),

  skillsFromResume: protectedProcedure.query(({ ctx }) => skillsFromLatestResume(ctx.user.id)),
});

const boardToken = /^[a-z0-9][a-z0-9_-]{0,59}$/i;
/** A career site's address, like careers.acme.com/global/en. */
const siteToken = /^(?=.{4,120}$)([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(\/[a-z0-9_-]+){0,3}$/;

export const jobSourcesRouter = router({
  list: adminProcedure.query(async () => {
    const [sources, settings, requests, index] = await Promise.all([
      listSources(),
      getJobSettings(),
      searchRequestsThisMonth(),
      readIndex(),
    ]);
    const order = { failing: 0, check: 1, ok: 2, off: 3 };
    return {
      sources: sources
        .map(source => ({ ...source, health: sourceHealth(source, settings, index.entries) }))
        .sort((a, b) => order[a.health.state] - order[b.health.state]),
      settings,
      searchConfigured: isJSearchConfigured(),
      searchRequestsThisMonth: requests,
      openJobs: index.entries.filter(e => !e.hidden).length,
      updatedAt: index.builtAt,
    };
  }),

  /** What company forms ask that nothing saved at setup answers. */
  forms: adminProcedure.query(() => listForms()),

  /** The newest open jobs, for the admin's daily look. */
  latest: adminProcedure.query(async () => {
    const { entries } = await readIndex();
    const open = entries.filter(e => !e.hidden);
    const dayAgo = Date.now() - 86_400_000;
    return {
      newToday: open.filter(e => Date.parse(e.firstSeenAt) >= dayAgo).length,
      jobs: open
        .sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt))
        .slice(0, 100)
        .map(e => ({ id: e.id, title: e.title, company: e.company, location: e.location, byEmail: !!e.applyEmail, firstSeenAt: e.firstSeenAt })),
    };
  }),

  add: adminProcedure
    .input(
      z
        .object({
          type: z.enum(JOB_SOURCE_TYPES),
          token: z.string().trim().min(2).max(120),
          company: z.string().trim().max(80),
        })
        .refine(v => isSearchSource(v.type) || ((isBigBoard(v.type) ? siteToken : boardToken).test(v.token) && v.company.length > 0), {
          message: "A company board needs its board name (letters, numbers, - or _), or the site's address for SuccessFactors and Phenom, and a company name.",
        })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const source = await addSource(input.type, input.token, isSearchSource(input.type) ? "" : input.company);
        await writeAudit({ actorId: ctx.user.id, action: "source.add", targetId: source.id });
        return source;
      } catch (error) {
        throw new TRPCError({ code: "CONFLICT", message: (error as Error).message });
      }
    }),

  setEnabled: adminProcedure
    .input(z.object({ id: z.string().max(120), enabled: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const source = (await listSources()).find(s => s.id === input.id);
      if (!source) throw new TRPCError({ code: "NOT_FOUND" });
      await saveSource({ ...source, enabled: input.enabled });
      await writeAudit({ actorId: ctx.user.id, action: input.enabled ? "source.on" : "source.off", targetId: source.id });
      return { success: true };
    }),

  remove: adminProcedure.input(z.object({ id: z.string().max(120) })).mutation(async ({ input, ctx }) => {
    await removeSource(input.id);
    await writeAudit({ actorId: ctx.user.id, action: "source.remove", targetId: input.id });
    return { success: true };
  }),

  saveSettings: adminProcedure
    .input(
      z.object({
        intervalHours: z.number().int().min(1).max(168),
        searchIntervalHours: z.number().int().min(6).max(720),
        searchMonthlyLimit: z.number().int().min(0).max(100_000),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await saveJobSettings(input);
      await writeAudit({ actorId: ctx.user.id, action: "source.schedule" });
      return { success: true };
    }),

  /** Runs every enabled source now. Also applies removed or disabled sources. */
  refresh: adminProcedure.mutation(async () => {
    // The web request is cut off at 120 seconds, so one press reads only a batch.
    const result = await runIngestion({ force: true, budgetMs: 50_000 });
    if (!result) throw new TRPCError({ code: "CONFLICT", message: "A refresh is already running." });
    return result;
  }),
});
