import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { ApplicationError } from "../applications/store";
import { fastCount, fastDone, fastKit, fastToday } from "./service";

export const fastApplyRouter = router({
  /** How many jobs are ready to fill. */
  count: protectedProcedure.query(({ ctx }) => fastCount(ctx.user.id)),
  /** The same, with today's limit and how many fit in all. */
  today: protectedProcedure.query(({ ctx }) => fastToday(ctx.user.id)),
  /** The jobs, answers and CV handed to the person's own extension. */
  kit: protectedProcedure.mutation(async ({ ctx }) => {
    const kit = await fastKit(ctx.user.id);
    if (!kit) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Add your CV first." });
    return kit;
  }),
  done: protectedProcedure
    .input(
      z.object({
        jobId: z.string().regex(/^[a-f0-9]{32}$/),
        answers: z.array(z.object({ label: z.string().min(1).max(140), value: z.string().max(2000) })).max(40),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        await fastDone(ctx.user.id, input.jobId, input.answers);
        return { success: true };
      } catch (error) {
        if (error instanceof ApplicationError) throw new TRPCError({ code: error.code, message: error.message });
        throw error;
      }
    }),
});
