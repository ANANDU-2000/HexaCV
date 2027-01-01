/**
 * The CV changes Auto Apply uses on its own: this job's skills first, and a
 * summary for the line of work. The summary is written once for each CV and line
 * of work, then used again. Reworded bullets wait for the person's yes and a
 * cover letter isn't emailed, so neither is written here; "Write again" on the
 * application still makes both.
 */
import { createHash } from "crypto";
import { mergeContent, resumeText, type ResumeChange } from "@shared/applications";
import { roleFamily, type RoleFamily } from "@shared/roles";
import { STRICT_REWRITE_RULES } from "../ai/grounding";
import { isAiPaused } from "../apiKeyManager";
import { isEffectivelyPaid } from "../billing/plans";
import * as db from "../db";
import { getStore } from "../store";
import { aiStopReason, trackedInvokeLLM, type TrackedInvokeOptions } from "../usageTracker";
import { buildChanges, checkDraft } from "./draft";
import { ApplicationError, getApplication, patchApplication, stable, type ApplicationRecord } from "./store";

const COLLECTION = "roleSummaries";

/** `summary` is null when the person's own words were the better choice. */
type RoleSummary = { id: string; userId: string; family: RoleFamily; cv: string; summary: string | null; updatedAt: string };

const WORK: Record<RoleFamily, string> = {
  testing: "software testing", sales: "sales", marketing: "marketing", hr: "HR", accounts: "accounts and finance", design: "design",
  data: "data", content: "content", teaching: "teaching", support: "support", software: "software",
};

async function writeSummary(app: ApplicationRecord, family: RoleFamily | null, opts: TrackedInvokeOptions): Promise<string> {
  const result = await trackedInvokeLLM(
    "application_tailor",
    {
      messages: [
        {
          role: "system",
          content:
            STRICT_REWRITE_RULES +
            "Rewrite only the SUMMARY of this CV so that what matters most for the given line of work comes first. " +
            "It is used for many jobs, so never name an employer being applied to or a job title being applied for. " +
            "Keep every fact the summary states. Return only the new summary as plain text.",
        },
        {
          role: "user",
          content: `CV\n${resumeText(mergeContent(app.sections)).slice(0, 6000)}\n\nSUMMARY\n${mergeContent(app.sections).summary}\n\nLINE OF WORK\n${family ? WORK[family] : app.job.title}`,
        },
      ],
      temperature: 0.2,
    },
    { ...opts, timeoutMs: 30_000 }
  );
  const raw = result.choices[0]?.message?.content;
  if (typeof raw !== "string" || !raw.trim()) throw new Error("No response from the model");
  return raw.trim();
}

/** The summary change for this job, with what to keep for the next one. */
async function summaryChanges(app: ApplicationRecord, opts: TrackedInvokeOptions): Promise<ResumeChange[]> {
  const rules = (summary?: string | null) => buildChanges(app, summary ? { summary } : {});
  if (!mergeContent(app.sections).summary?.trim()) return rules();

  const family = roleFamily(app.job.title);
  const id = `${app.userId}_${family}`;
  const cv = createHash("sha256").update(stable(app.sections)).digest("hex");
  const saved = family ? await getStore().get<RoleSummary>(COLLECTION, id) : null;
  if (saved?.cv === cv) return rules(saved.summary);

  const written = rules(await writeSummary(app, family, opts));
  const checked = await checkDraft(app, written, "", opts);
  // Nobody reads this before it goes, so an unchecked summary isn't used or kept.
  if (!checked.reviewed) return rules();
  const summary = checked.changes.find(c => c.kind === "summary")?.after[0] ?? null;
  const general = !summary || !summary.toLowerCase().includes(app.job.company.trim().toLowerCase() || "\n");
  if (family && general) {
    await getStore().set(COLLECTION, id, { id, userId: app.userId, family, cv, summary, updatedAt: new Date().toISOString() } satisfies RoleSummary);
  }
  return checked.changes;
}

export async function writeQuickDraft(userId: string, id: string): Promise<ApplicationRecord> {
  if (isAiPaused()) throw new ApplicationError("PRECONDITION_FAILED", "AI is temporarily unavailable. Try again shortly.");
  const paid = isEffectivelyPaid(await db.getSubscription(userId));
  const stopped = await aiStopReason(userId, paid);
  if (stopped) throw new ApplicationError("PRECONDITION_FAILED", stopped);

  const app = await getApplication(userId, id);
  let changes: ResumeChange[];
  try {
    changes = await summaryChanges(app, { userId, planTier: paid ? "paid" : "free", applicationId: id });
  } catch (error) {
    console.warn("[applications] quick draft failed:", (error as Error).message);
    throw new ApplicationError("INTERNAL_SERVER_ERROR", "Couldn't fit the CV to this job. Hexa tries again later.");
  }
  return patchApplication(userId, id, current => {
    if (stable(current.sections) !== stable(app.sections)) {
      throw new ApplicationError("PRECONDITION_FAILED", "The CV changed while this was written. Hexa tries again later.");
    }
    return { changes, draftedAt: new Date().toISOString(), unchecked: false };
  });
}
