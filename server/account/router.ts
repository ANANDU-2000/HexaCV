/** Export and delete: available to any signed-in person, suspended or not. */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { deleteAuthUser } from "../_core/auth";
import { onceAtATime } from "../_core/singleFlight";
import { liveSession, recentSignIn, router, signedInProcedure } from "../_core/trpc";
import { writeAudit } from "../admin/audit";
import { countAdmins } from "../db";
import { exportAccount, deleteAccountData } from "./data";
import { rememberDeleted } from "./tombstone";

export const accountRouter = router({
  export: signedInProcedure.use(liveSession).mutation(({ ctx }) => exportAccount(ctx.user.id)),

  delete: signedInProcedure
    .use(liveSession)
    .use(recentSignIn)
    .input(z.object({ confirm: z.literal("DELETE") }))
    .mutation(({ ctx }) =>
      // One change to who is an admin at a time, so two can't remove each other.
      onceAtATime(["admin-roles"], async () => {
        if (ctx.user.role === "admin" && (await countAdmins()) <= 1) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "You are the only admin. Give someone else admin access first.",
          });
        }
        await rememberDeleted(ctx.user.id);
        await deleteAccountData(ctx.user.id);
        await deleteAuthUser(ctx.user.id);
        await writeAudit({ actorId: ctx.user.id, action: "account.delete", targetId: ctx.user.id });
        return { success: true as const };
      })
    ),
});
