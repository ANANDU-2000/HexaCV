import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { formUrl } from "@shared/cloudApply";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { ApplicationError, getApplication } from "../applications/store";
import { getDetails } from "../applications/mainCv";
import { getJob } from "../jobs/search";
import { cloudKey } from "./browser";
import {
  cloudState,
  cloudUsers,
  consent,
  getCloudRecord,
  getCloudSettings,
  listForms,
  liveForm,
  monthUsage,
  runCloudApply,
  saveAnswers,
  saveCloudSettings,
  saveDetails,
} from "./service";

const ref = z.object({ applicationId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/) });

async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApplicationError) throw new TRPCError({ code: error.code, message: error.message });
    throw error;
  }
}

export const cloudApplyRouter = router({
  /** Everything the Apply for me panel needs for one application. */
  get: protectedProcedure.input(ref).query(({ ctx, input }) =>
    run(async () => {
      const app = await getApplication(ctx.user.id, input.applicationId);
      const job = app.jobId ? await getJob(app.jobId) : null;
      const [state, record] = await Promise.all([cloudState(ctx.user.id), getCloudRecord(ctx.user.id, input.applicationId)]);
      return { ...state, supported: !!formUrl(job?.applyUrl), open: ["draft", "ready"].includes(app.status), record };
    })
  ),
  live: protectedProcedure.input(ref).query(({ ctx, input }) => liveForm(ctx.user.id, input.applicationId)),
  forms: protectedProcedure.query(({ ctx }) => listForms(ctx.user.id)),
  consent: protectedProcedure.mutation(({ ctx }) => consent(ctx.user.id)),
  /** Set up once; forms and emails are filled from it. */
  myDetails: protectedProcedure.query(({ ctx }) => getDetails(ctx.user.id)),
  details: protectedProcedure
    .input(z.object({ details: z.record(z.string().max(30), z.string().max(300)) }))
    .mutation(({ ctx, input }) => saveDetails(ctx.user.id, input.details)),
  answers: protectedProcedure
    .input(z.object({ answers: z.array(z.object({ label: z.string().min(1).max(140), value: z.string().max(2000) })).max(40) }))
    .mutation(({ ctx, input }) => saveAnswers(ctx.user.id, input.answers)),
  fill: protectedProcedure.input(ref).mutation(({ ctx, input }) => run(() => runCloudApply(ctx.user.id, input.applicationId, false))),
  send: protectedProcedure.input(ref).mutation(({ ctx, input }) => run(() => runCloudApply(ctx.user.id, input.applicationId, true))),

  admin: adminProcedure.query(async () => {
    const [settings, month, users] = await Promise.all([getCloudSettings(), monthUsage(), cloudUsers()]);
    return { users, settings, keySet: !!cloudKey(), month: { runs: month.runs, hours: month.seconds / 3600, ownHours: month.ownSeconds / 3600, sent: month.sent, handover: month.handover, failed: month.failed } };
  }),
  saveSettings: adminProcedure
    .input(
      z.object({
        enabled: z.boolean(),
        who: z.enum(["admins", "everyone"]),
        provider: z.enum(["cloudbrowser", "own"]),
        ownMonthlyHours: z.number().int().min(0).max(250),
        monthlyHours: z.number().int().min(0).max(250),
        dailyRuns: z.number().int().min(0).max(5000),
        userDailyRuns: z.number().int().min(1).max(100),
        trialEndsAt: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
      })
    )
    .mutation(({ input }) => saveCloudSettings(input)),
});
