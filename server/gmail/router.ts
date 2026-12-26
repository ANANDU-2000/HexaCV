import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getRule, patchRule } from "../automation/access";
import { cancelQueued } from "../automation/send";
import { GmailError } from "./client";
import { connectionStatus, disconnect, finishConnect, gmailAvailable, startConnect } from "./connection";

function needSetup() {
  if (!gmailAvailable()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Gmail sending is not set up yet." });
  }
}

export const gmailRouter = router({
  status: protectedProcedure.query(({ ctx }) => connectionStatus(ctx.user.id)),

  connect: protectedProcedure
    .input(z.object({ returnTo: z.string().max(220) }).optional())
    .mutation(async ({ input, ctx }) => {
      needSetup();
      return { url: await startConnect(ctx.user.id, input?.returnTo) };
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
    // Nothing is left waiting for an inbox that is no longer there.
    await cancelQueued(ctx.user.id, "You disconnected Gmail.");
    if ((await getRule(ctx.user.id)).status === "active") {
      await patchRule(ctx.user.id, { status: "paused", note: "You disconnected Gmail. Connect it again, then resume." });
    }
    return { success: true };
  }),
});
