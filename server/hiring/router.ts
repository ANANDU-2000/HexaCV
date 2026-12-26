import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";
import { isEffectivelyPaid } from "../billing/plans";
import { MAX_POST, analyzePost } from "./analyze";
import { PostError, listPosts, removePost, savePost } from "./posts";

const text = z.string().trim().min(30, "Paste the whole post.").max(MAX_POST);
const url = z.string().trim().max(2000);

export const hiringRouter = router({
  analyze: protectedProcedure.input(z.object({ text, sourceUrl: url.default("") })).mutation(async ({ input, ctx }) => {
    const paid = isEffectivelyPaid(await db.getSubscription(ctx.user.id));
    return analyzePost(input.text, input.sourceUrl, { userId: ctx.user.id, planTier: paid ? "paid" : "free" });
  }),

  save: protectedProcedure
    .input(
      z.object({
        text,
        sourceUrl: url.default(""),
        title: z.string().trim().min(2, "Add the job title.").max(150),
        company: z.string().trim().min(1, "Add the company.").max(100),
        location: z.string().trim().max(150).default(""),
        deadline: z.string().trim().max(40).default(""),
        salary: z.string().trim().max(60).default(""),
        applyUrl: url.default(""),
        postedOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .default(null),
        email: z.string().trim().email().max(200).nullable().default(null),
        confirmEmail: z.boolean().default(false),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        return await savePost(ctx.user.id, input);
      } catch (error) {
        if (error instanceof PostError) throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
        throw error;
      }
    }),

  list: protectedProcedure.query(({ ctx }) => listPosts(ctx.user.id)),

  remove: protectedProcedure.input(z.object({ id: z.string().regex(/^[a-f0-9]{32}$/) })).mutation(async ({ input, ctx }) => {
    await removePost(ctx.user.id, input.id);
    return { success: true };
  }),
});
