/**
 * Writes one application's draft. One credit per application, taken on the first
 * draft and given back if it fails. Used by the studio and by Auto Apply, which
 * takes no credit: it is paid for in sends, used only when Gmail accepts an email.
 */
import { MAX_DRAFTS } from "@shared/applications";
import { isAiPaused } from "../apiKeyManager";
import { isEffectivelyPaid } from "../billing/plans";
import { consumeBuildCredit, releaseBuildCredit } from "../credits";
import * as db from "../db";
import { aiStopReason } from "../usageTracker";
import { draftApplication } from "./draft";
import { ApplicationError, patchApplication, stable, type ApplicationRecord } from "./store";

const LOCK_MS = 3 * 60_000;
const MIN_DESCRIPTION = 80;

export async function writeDraft(
  userId: string,
  id: string,
  questions: string[],
  options: { chargeCredit?: boolean } = {}
): Promise<ApplicationRecord> {
  const charge = options.chargeCredit !== false;
  if (isAiPaused()) {
    throw new ApplicationError("PRECONDITION_FAILED", "AI is temporarily unavailable. Try again shortly.");
  }
  const paid = isEffectivelyPaid(await db.getSubscription(userId));
  // Said plainly here, before a credit is taken for a draft that can't be written.
  const stopped = await aiStopReason(userId, paid);
  if (stopped) throw new ApplicationError("PRECONDITION_FAILED", stopped);

  const app = await patchApplication(userId, id, current => {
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
  const charged = firstDraft && charge && !app.freeRetry;
  if (charged && !(await consumeBuildCredit(userId, app.id)).ok) {
    await unlock();
    throw new ApplicationError("PAYMENT_REQUIRED", "You're out of credits. A Pro pass adds more.");
  }

  try {
    const draft = await draftApplication(app, questions, { userId, planTier: paid ? "paid" : "free", applicationId: app.id });
    if (!draft.changes.length && !draft.coverLetter && !draft.answers.some(a => a.answer)) {
      throw new Error("Nothing usable came back");
    }
    return await patchApplication(userId, app.id, current => {
      // Another CV was chosen meanwhile, so these lines belong to the old one.
      if (stable(current.sections) !== stable(app.sections)) throw new Error("the CV changed while this was written");
      // Right after a switch of CV, the person's own letter and answers stay.
      const keep = current.ownLetter && !current.draftedAt;
      return {
        changes: draft.changes,
        answers: keep && current.answers.length ? current.answers : draft.answers,
        coverLetter: keep && current.coverLetter ? current.coverLetter : draft.coverLetter || current.coverLetter,
        ownLetter: !!keep,
        draftedAt: new Date().toISOString(),
        // An unchecked letter carried over keeps the warning with it.
        unchecked: !draft.reviewed || (!draft.coverLetter && !!current.coverLetter && !!current.unchecked),
        draftCount: current.draftCount + 1,
        draftingUntil: null,
      };
    });
  } catch (error) {
    console.warn("[applications] draft failed:", (error as Error).message);
    if (charged) await releaseBuildCredit(userId, app.id);
    await patchApplication(userId, app.id, () => ({ draftingUntil: null, ...(!charge && firstDraft && { freeRetry: true }) }));
    throw new ApplicationError(
      "INTERNAL_SERVER_ERROR",
      `Couldn't write the draft${charged ? ", so no credit was used" : ""}. Try again.`
    );
  }
}
