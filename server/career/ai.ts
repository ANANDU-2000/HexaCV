/** What every Phase 2 AI feature shares: the pause switch, credits and checked JSON replies. */
import { TRPCError } from "@trpc/server";
import type { z } from "zod";
import { isAiPaused } from "../apiKeyManager";
import { isEffectivelyPaid } from "../billing/plans";
import { consumeBuildCredit, releaseBuildCredit } from "../credits";
import * as db from "../db";
import { trackedInvokeLLM, type TrackedInvokeOptions } from "../usageTracker";

export async function aiOptions(userId: string): Promise<TrackedInvokeOptions> {
  if (isAiPaused()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "AI is temporarily unavailable. Try again shortly." });
  }
  const paid = isEffectivelyPaid(await db.getSubscription(userId));
  return { userId, planTier: paid ? "paid" : "free", timeoutMs: 45_000 };
}

export async function askJson<S extends z.ZodTypeAny>(
  stage: string,
  system: string,
  user: string,
  schema: S,
  opts: TrackedInvokeOptions
): Promise<z.output<S>> {
  const result = await trackedInvokeLLM(
    stage,
    {
      messages: [
        { role: "system", content: `${system} Answer with one JSON object and nothing else.` },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    },
    opts
  );
  const raw = result.choices[0]?.message?.content;
  if (typeof raw !== "string" || !raw.trim()) throw new Error("Empty reply");
  return schema.parse(JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, "")));
}

/**
 * Charges one credit for `chargeId`, runs the work, and gives the credit back if
 * it fails. A charge already held is not taken again.
 */
export async function withCredit<T>(userId: string, chargeId: string, what: string, work: () => Promise<T>): Promise<T> {
  if (!(await consumeBuildCredit(userId, chargeId)).ok) {
    throw new TRPCError({ code: "PAYMENT_REQUIRED", message: "You're out of credits. A Pro pass adds more." });
  }
  try {
    return await work();
  } catch (error) {
    await releaseBuildCredit(userId, chargeId);
    throw aiFailure(error, `${what}, so no credit was used`);
  }
}

export function aiFailure(error: unknown, what: string): TRPCError {
  if (error instanceof TRPCError) return error;
  const message = (error as Error).message;
  console.warn("[career] AI call failed:", message);
  if (/quota/i.test(message)) return new TRPCError({ code: "TOO_MANY_REQUESTS", message });
  return new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Couldn't ${what}. Try again.` });
}
