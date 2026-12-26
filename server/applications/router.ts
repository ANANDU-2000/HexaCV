/** tRPC routes for the application studio and tracker. All need a signed-in user. */
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  APPLICATION_STATUSES,
  MAX_DRAFTS,
  MAX_QUESTIONS,
  applyChanges,
  mergeContent,
  resumeText,
} from "@shared/applications";
import { extractSkills } from "@shared/skills";
import { protectedProcedure, router } from "../_core/trpc";
import { isAiPaused } from "../apiKeyManager";
import { consumeBuildCredit, releaseBuildCredit } from "../credits";
import * as db from "../db";
import { safeApplyUrl } from "../jobs/normalize";
import { PdfError, cvFileName, renderCvPdf } from "../cv/pdf";
import { isEffectivelyPaid } from "../billing/plans";
import { draftApplication, jobSkills } from "./draft";
import {
  ApplicationError,
  createApplication,
  getApplication,
  listApplications,
  patchApplication,
  removeApplication,
  type ApplicationRecord,
} from "./store";

const LOCK_MS = 3 * 60_000;
const MIN_DESCRIPTION = 80;

const applicationId = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);

const link = z
  .string()
  .trim()
  .max(2000)
  .refine(v => !v || safeApplyUrl(v) !== null, { message: "The link must be a full https:// address." });

/** Turns expected failures into the matching tRPC error. */
async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApplicationError) throw new TRPCError({ code: error.code, message: error.message });
    throw error;
  }
}

function view(record: ApplicationRecord) {
  const { userId: _, draftingUntil: __, ...application } = record;
  const have = new Set(extractSkills(resumeText(mergeContent(record.sections))));
  const wanted = jobSkills(record);
  return {
    application,
    skills: {
      matched: wanted.filter(s => have.has(s)),
      missing: wanted.filter(s => !have.has(s)),
    },
    draftsLeft: Math.max(0, MAX_DRAFTS - record.draftCount),
    canDraft: record.job.description.length >= MIN_DESCRIPTION,
  };
}

export const applicationsRouter = router({
  list: protectedProcedure.query(({ ctx }) => listApplications(ctx.user.id)),

  get: protectedProcedure
    .input(z.object({ id: applicationId }))
    .query(({ input, ctx }) => run(async () => view(await getApplication(ctx.user.id, input.id)))),

  create: protectedProcedure
    .input(
      z.object({
        resumeId: z.string().min(1).max(64),
        jobId: z
          .string()
          .regex(/^[a-f0-9]{32}$/)
          .optional(),
        postId: z
          .string()
          .regex(/^[a-f0-9]{32}$/)
          .optional(),
        job: z
          .object({
            title: z.string().trim().min(2).max(150),
            company: z.string().trim().min(1).max(100),
            location: z.string().trim().max(150),
            applyUrl: link,
            description: z.string().trim().max(20_000),
          })
          .optional(),
      })
    )
    .mutation(({ input, ctx }) =>
      run(async () => {
        const { resumeId, jobId, postId, job } = input;
        if (jobId) return { id: await createApplication(ctx.user.id, { resumeId, jobId }) };
        if (postId) return { id: await createApplication(ctx.user.id, { resumeId, postId }) };
        if (!job) throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a job or describe one." });
        const applyUrl = job.applyUrl ? safeApplyUrl(job.applyUrl) : null;
        return { id: await createApplication(ctx.user.id, { resumeId, job: { ...job, applyUrl } }) };
      })
    ),

  /**
   * Drafts the resume changes, answers and cover letter. One credit per
   * application, taken on the first draft and given back if it fails.
   */
  draft: protectedProcedure
    .input(
      z.object({
        id: applicationId,
        questions: z.array(z.string().trim().min(1).max(200)).max(MAX_QUESTIONS),
      })
    )
    .mutation(({ input, ctx }) =>
      run(async () => {
        const userId = ctx.user.id;
        if (isAiPaused()) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "AI is temporarily unavailable. Try again shortly." });
        }
        const paid = isEffectivelyPaid(await db.getSubscription(userId));

        const app = await patchApplication(userId, input.id, current => {
          if (current.job.description.length < MIN_DESCRIPTION) {
            throw new ApplicationError("PRECONDITION_FAILED", "This job has too little description to tailor to.");
          }
          if (current.draftCount >= MAX_DRAFTS) {
            throw new ApplicationError("PRECONDITION_FAILED", `You've used all ${MAX_DRAFTS} drafts for this application.`);
          }
          if (current.draftingUntil && current.draftingUntil > Date.now()) {
            throw new ApplicationError("PRECONDITION_FAILED", "A draft is already being written.");
          }
          return { draftingUntil: Date.now() + LOCK_MS };
        });

        const unlock = () => patchApplication(userId, app.id, () => ({ draftingUntil: null }));
        const firstDraft = !app.draftedAt;
        if (firstDraft && !(await consumeBuildCredit(userId, app.id)).ok) {
          await unlock();
          throw new TRPCError({ code: "PAYMENT_REQUIRED", message: "You're out of credits. A Pro pass adds more." });
        }

        try {
          const draft = await draftApplication(app, input.questions, {
            userId,
            planTier: paid ? "paid" : "free",
          });
          if (!draft.changes.length && !draft.coverLetter && !draft.answers.some(a => a.answer)) {
            throw new Error("Nothing usable came back");
          }
          const saved = await patchApplication(userId, app.id, current => ({
            changes: draft.changes,
            answers: draft.answers,
            coverLetter: draft.coverLetter || current.coverLetter,
            draftedAt: new Date().toISOString(),
            draftCount: current.draftCount + 1,
            draftingUntil: null,
          }));
          return view(saved);
        } catch (error) {
          console.warn("[applications] draft failed:", (error as Error).message);
          if (firstDraft) await releaseBuildCredit(userId, app.id);
          await unlock();
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `Couldn't write the draft${firstDraft ? ", so no credit was used" : ""}. Try again.`,
          });
        }
      })
    ),

  save: protectedProcedure
    .input(
      z.object({
        id: applicationId,
        accepted: z.record(z.string().max(120), z.boolean()).optional(),
        coverLetter: z.string().max(6000).optional(),
        answers: z
          .array(z.object({ question: z.string().max(200), answer: z.string().max(2000) }))
          .max(MAX_QUESTIONS)
          .optional(),
        notes: z.string().max(4000).optional(),
        followUpDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .optional(),
        status: z.enum(APPLICATION_STATUSES).optional(),
        interviewAt: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
          .nullable()
          .optional(),
        outcomeNote: z.string().max(1000).optional(),
      })
    )
    .mutation(({ input, ctx }) =>
      run(async () => {
        const { id, accepted, ...fields } = input;
        const saved = await patchApplication(ctx.user.id, id, current => ({
          ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)),
          ...(accepted && {
            changes: current.changes.map(c => ({ ...c, accepted: accepted[c.id] ?? c.accepted })),
          }),
          ...(fields.status === "applied" && !current.appliedAt && { appliedAt: new Date().toISOString() }),
        }));
        return view(saved);
      })
    ),

  /** The tailored CV, with the accepted changes, as a PDF. */
  pdf: protectedProcedure.input(z.object({ id: applicationId })).mutation(({ input, ctx }) =>
    run(async () => {
      const app = await getApplication(ctx.user.id, input.id);
      const sections = applyChanges(app.sections, app.changes, jobSkills(app));
      try {
        return { name: cvFileName(sections, app.job.company), base64: renderCvPdf(sections).toString("base64") };
      } catch (error) {
        if (error instanceof PdfError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        throw error;
      }
    })
  ),

  /** Keeps the tailored version, with the accepted changes, as its own resume. */
  saveAsResume: protectedProcedure.input(z.object({ id: applicationId })).mutation(({ input, ctx }) =>
    run(async () => {
      const app = await getApplication(ctx.user.id, input.id);
      const sections = applyChanges(app.sections, app.changes, jobSkills(app));
      const resume = await db.createResume({
        id: nanoid(),
        userId: ctx.user.id,
        title: `${app.job.title} - ${app.job.company}`.slice(0, 200),
        templateId: "classic-ats-blue",
        content: JSON.stringify({ sections }),
        jobDescriptionId: null,
      });
      return { resumeId: resume.id };
    })
  ),

  remove: protectedProcedure.input(z.object({ id: applicationId })).mutation(({ input, ctx }) =>
    run(async () => {
      await removeApplication(ctx.user.id, input.id);
      return { success: true };
    })
  ),
});
