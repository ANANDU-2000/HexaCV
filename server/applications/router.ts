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
import { templateOf } from "@shared/cvTemplates";
import { extractSkills } from "@shared/skills";
import { protectedProcedure, router } from "../_core/trpc";
import { isAiPaused } from "../apiKeyManager";
import * as db from "../db";
import { safeApplyUrl } from "../jobs/normalize";
import { isEffectivelyPaid } from "../billing/plans";
import { jobSkills } from "./draft";
import { writeDraft } from "./draftService";
import { composeEmail } from "./email";
import { getDetails, mainResume } from "./mainCv";
import { changeCv } from "./useCv";
import {
  ApplicationError,
  createApplication,
  getApplication,
  listApplications,
  patchApplication,
  removeApplication,
  stable,
  type ApplicationRecord,
} from "./store";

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

async function mainResumeId(userId: string): Promise<string> {
  const id = (await mainResume(userId))?.id;
  if (!id) throw new ApplicationError("PRECONDITION_FAILED", "Add your CV first.");
  return id;
}

function view(record: ApplicationRecord) {
  const { userId: _, draftingUntil: __, freeRetry, ...application } = record;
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
    freeRetry: !!freeRetry,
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
        resumeId: z.string().min(1).max(64).optional(),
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
        const { jobId, postId, job } = input;
        const resumeId = input.resumeId ?? (await mainResumeId(ctx.user.id));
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
    .mutation(({ input, ctx }) => run(async () => view(await writeDraft(ctx.user.id, input.id, input.questions)))),

  /**
   * Writes the email once. AI is used only where a credit already paid for the draft,
   * so a plain email nobody touched is written again after a draft that failed at first.
   */
  writeEmail: protectedProcedure.input(z.object({ id: applicationId })).mutation(({ input, ctx }) =>
    run(async () => {
      const userId = ctx.user.id;
      const app = await getApplication(userId, input.id);
      const replaceable = (a: typeof app) =>
        !a.email || (a.email.source === "template" && !a.email.edited && !!a.draftedAt && a.delivery?.status !== "scheduled");
      if (!replaceable(app)) return view(app);
      const paid = isEffectivelyPaid(await db.getSubscription(userId));
      // Written from the CV as it will be attached.
      const tailored = { ...app, sections: applyChanges(app.sections, app.changes, jobSkills(app)) };
      const email = await composeEmail(tailored, {
        useAi: !!app.draftedAt && !isAiPaused(),
        opts: { userId, planTier: paid ? "paid" : "free", applicationId: app.id },
        details: await getDetails(userId),
      });
      return view(await patchApplication(userId, app.id, current => ({
        // Not if another CV was chosen while it was being written.
        email: replaceable(current) && stable(current.sections) === stable(app.sections) ? email : current.email,
      })));
    })
  ),

  save: protectedProcedure
    .input(
      z.object({
        id: applicationId,
        accepted: z.record(z.string().max(120), z.boolean()).optional(),
        own: z.record(z.string().max(120), z.array(z.number().int().min(0).max(200)).max(200)).optional(),
        coverLetter: z.string().max(6000).optional(),
        email: z.object({ subject: z.string().max(200), body: z.string().max(4000) }).optional(),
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
        const { id, accepted, own, email, ...fields } = input;
        const saved = await patchApplication(ctx.user.id, id, current => ({
          ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)),
          ...(email && {
            email: {
              ...email,
              source: current.email?.source ?? "template",
              edited: !!current.email?.edited || email.subject !== current.email?.subject || email.body !== current.email?.body,
            },
          }),
          ...(accepted && {
            changes: current.changes.map(c => ({ ...c, accepted: accepted[c.id] ?? c.accepted, ...(own && { own: own[c.id] ?? [] }) })),
          }),
          ...(((fields.coverLetter !== undefined && fields.coverLetter !== current.coverLetter) ||
            (fields.answers && JSON.stringify(fields.answers.map(a => a.answer)) !== JSON.stringify(current.answers.map(a => a.answer)))) && { ownLetter: true }),
          ...((fields.status === "applied" || fields.status === "replied") && !current.appliedAt && { appliedAt: new Date().toISOString() }),
          ...(fields.status === "replied" && !current.repliedAt && { repliedAt: new Date().toISOString() }),
        }));
        return view(saved);
      })
    ),

  /** Another CV for this one job. Everything written from the old one is written again. */
  changeCv: protectedProcedure
    .input(z.object({ id: applicationId, resumeId: z.string().min(1).max(64) }))
    .mutation(({ input, ctx }) => run(async () => view(await changeCv(ctx.user.id, input.id, input.resumeId)))),

  /** Keeps the tailored version, with the accepted changes, as its own resume. */
  saveAsResume: protectedProcedure.input(z.object({ id: applicationId })).mutation(({ input, ctx }) =>
    run(async () => {
      const app = await getApplication(ctx.user.id, input.id);
      const sections = applyChanges(app.sections, app.changes, jobSkills(app));
      const resume = await db.createResume({
        id: nanoid(),
        userId: ctx.user.id,
        title: `${app.job.title} - ${app.job.company}`.slice(0, 200),
        templateId: templateOf(app.templateId).id,
        content: JSON.stringify({ sections }),
        jobDescriptionId: null,
        tailored: true,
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
