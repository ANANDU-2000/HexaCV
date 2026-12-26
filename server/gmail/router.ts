import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { GmailError } from "./client";
import { connectionStatus, disconnect, finishConnect, gmailAvailable, startConnect } from "./connection";

function needSetup() {
  if (!gmailAvailable()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Gmail sending is not set up yet." });
  }
}

export const gmailRouter = router({
  status: protectedProcedure.query(({ ctx }) => connectionStatus(ctx.user.id)),

  connect: protectedProcedure.mutation(async ({ ctx }) => {
    needSetup();
    return { url: await startConnect(ctx.user.id) };
  }),

  finish: protectedProcedure.input(z.object({ ticket: z.string().max(64) })).mutation(async ({ input, ctx }) => {
    needSetup();
    try {
      return await finishConnect(ctx.user.id, input.ticket);
    } catch (error) {
      if (error instanceof GmailError) throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
      throw error;
    }
  }),

  disconnect: protectedProcedure.mutation(async ({ ctx }) => {
    await disconnect(ctx.user.id);
    return { success: true };
  }),
});
