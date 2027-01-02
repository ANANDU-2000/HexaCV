/** A new password account confirms its email before any model is called for it. */
import { TRPCError } from "@trpc/server";
import { getUser } from "../db";

export const EMAIL_CHECK_MSG = "Confirm your email to use AI features. Open the link we sent, then try again.";

export async function assertEmailConfirmed(userId: string | number | null | undefined): Promise<void> {
  if (userId && (await getUser(String(userId)))?.needsEmailCheck) {
    throw new TRPCError({ code: "FORBIDDEN", message: EMAIL_CHECK_MSG });
  }
}
