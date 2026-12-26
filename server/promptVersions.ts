/**
 * C5 — prompt_versions + resume_evaluations helpers.
 * Never mutate an active prompt body — insert + promote instead.
 */
import { randomUUID } from "crypto";
import { AI_GROUNDING_RULES } from "./ai/grounding";
import { getStore } from "./store";

export type PromptVersion = {
  id: string;
  stage: string;
  version: number;
  body: string;
  isActive: boolean;
  createdAt: Date;
  createdBy: string | null;
};

export type ResumeEvaluation = {
  id: string;
  userId: string | null;
  resumeId: string | null;
  stage: string;
  promptVersionId: string | null;
  rating: "up" | "down";
  note: string | null;
  overallScore: number | null;
  createdAt: Date;
};

export const DEFAULT_REWRITE_PROMPT_BODY =
  AI_GROUNDING_RULES +
  "Generate a professional resume JSON matching the schema. " +
  "Use ONLY facts from the Extract JSON. Use Target keywords to prioritize wording — never invent skills. " +
  "Return only the JSON object.";

export async function ensureDefaultRewritePrompt(): Promise<void> {
  const existing = await getActivePrompt("rewrite");
  if (existing) return;
  await insertPromptVersion({
    stage: "rewrite",
    body: DEFAULT_REWRITE_PROMPT_BODY,
    createdBy: "system-c5-seed",
    promote: true,
  });
}

export async function getActivePrompt(
  stage: string
): Promise<PromptVersion | null> {
  await ensureDefaultRewritePromptIfNeeded(stage);
  const [active] = await getStore().list<PromptVersion>("promptVersions", {
    where: [
      ["stage", "==", stage],
      ["isActive", "==", true],
    ],
    limit: 1,
  });
  return active ?? null;
}

async function ensureDefaultRewritePromptIfNeeded(stage: string): Promise<void> {
  if (stage !== "rewrite") return;
  const count = await getStore().count("promptVersions", [
    ["stage", "==", "rewrite"],
  ]);
  if (count === 0) {
    await insertPromptVersion({
      stage: "rewrite",
      body: DEFAULT_REWRITE_PROMPT_BODY,
      createdBy: "system-c5-seed",
      promote: true,
    });
  }
}

export async function listPromptVersions(
  stage?: string
): Promise<PromptVersion[]> {
  const rows = await getStore().list<PromptVersion>(
    "promptVersions",
    stage ? { where: [["stage", "==", stage]] } : undefined
  );
  return rows.sort((a, b) => b.version - a.version);
}

export type InsertPromptVersionInput = {
  stage: string;
  body: string;
  createdBy?: string | null;
  /** If true, deactivate other versions for stage and activate this one. */
  promote?: boolean;
};

/** Insert a new version. Never edits an existing active body in place. */
export async function insertPromptVersion(
  input: InsertPromptVersionInput
): Promise<PromptVersion> {
  const existing = await listPromptVersions(input.stage);
  const row: PromptVersion = {
    id: randomUUID(),
    stage: input.stage,
    version: (existing[0]?.version ?? 0) + 1,
    body: input.body,
    isActive: false,
    createdAt: new Date(),
    createdBy: input.createdBy || null,
  };
  await getStore().set("promptVersions", row.id, row);
  if (!input.promote) return row;
  return (await promotePromptVersion(row.id)) ?? row;
}

/** Flip isActive: only this id active for its stage. Does not change body. */
export async function promotePromptVersion(
  id: string
): Promise<PromptVersion | null> {
  const store = getStore();
  const target = await store.get<PromptVersion>("promptVersions", id);
  if (!target) return null;

  const siblings = await listPromptVersions(target.stage);
  await store.transaction(async tx => {
    for (const row of siblings) {
      tx.set("promptVersions", row.id, { ...row, isActive: row.id === id });
    }
  });
  return { ...target, isActive: true };
}

export type InsertResumeEvaluationInput = {
  userId?: string | null;
  resumeId?: string | null;
  stage: string;
  promptVersionId?: string | null;
  rating: "up" | "down";
  note?: string | null;
  overallScore?: number | null;
};

export async function insertResumeEvaluation(
  input: InsertResumeEvaluationInput
): Promise<ResumeEvaluation> {
  const row: ResumeEvaluation = {
    id: randomUUID(),
    userId: input.userId ?? null,
    resumeId: input.resumeId ?? null,
    stage: input.stage,
    promptVersionId: input.promptVersionId ?? null,
    rating: input.rating,
    note: input.note ?? null,
    overallScore: input.overallScore ?? null,
    createdAt: new Date(),
  };
  await getStore().set("resumeEvaluations", row.id, row);
  return row;
}
