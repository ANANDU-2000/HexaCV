/** A 30/60/90-day plan for the skills a target asks for and the person lacks. */
import { TRPCError } from "@trpc/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { stripLinks, type Phase, type Roadmap } from "@shared/career";
import { getStore } from "../store";
import { aiOptions, askJson, withCredit } from "./ai";
import { gapsFor, type GapTarget } from "./recommend";

const COLLECTION = "roadmaps";
export const MAX_ROADMAPS = 20;

type Record_ = Roadmap & { userId: string };

const activity = z.object({ skill: z.string(), title: z.string().min(3), detail: z.string().default("") });
const reply = z.object({
  day30: z.array(activity),
  day60: z.array(activity),
  day90: z.array(activity),
});

const notFound = () => new TRPCError({ code: "NOT_FOUND", message: "Roadmap not found." });
const view = ({ userId: _, ...roadmap }: Record_): Roadmap => roadmap;

export async function createRoadmap(userId: string, target: GapTarget): Promise<Roadmap> {
  const opts = await aiOptions(userId);
  const found = await gapsFor(userId, target);
  const missing = found.gaps.filter(g => !g.have).slice(0, 8);
  if (!missing.length) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: found.gaps.length
        ? "You already list every skill it names, so there is no gap to plan for."
        : "No listed skills were found for that target.",
    });
  }
  if ((await getStore().count(COLLECTION, [["userId", "==", userId]])) >= MAX_ROADMAPS) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: `You can keep ${MAX_ROADMAPS} roadmaps. Delete one first.` });
  }

  const id = `roadmap_${randomUUID().replace(/-/g, "")}`;
  return withCredit(userId, id, "write the roadmap", async () => {
    const ai = await askJson(
      "career_roadmap",
      "You plan study for an early-career tech job seeker. Using only the missing skills given, write practical activities " +
        "for the first 30 days (basics), days 31-60 (practice with a small project) and days 61-90 (depth and interview readiness). " +
        "Two to five activities per period. Never name a website, course or URL. Never promise a job. " +
        'Shape: {"day30":[{"skill","title","detail"}],"day60":[...],"day90":[...]}; "skill" must be one of the missing skills.',
      JSON.stringify({ target: found.target, missingSkills: missing.map(g => ({ skill: g.skill, importance: g.importance })) }),
      reply,
      opts
    );
    const allowed = new Map(missing.map(g => [g.skill.toLowerCase(), g.skill]));
    let n = 0;
    const phases: Phase[] = ([[30, ai.day30], [60, ai.day60], [90, ai.day90]] as const).map(([days, list]) => ({
      days,
      activities: list
        .filter(a => allowed.has(a.skill.toLowerCase()))
        .slice(0, 6)
        .map(a => ({
          id: `a${++n}`,
          skill: allowed.get(a.skill.toLowerCase())!,
          title: stripLinks(a.title).slice(0, 160),
          detail: stripLinks(a.detail).slice(0, 500),
          done: false,
        })),
    }));
    if (phases.some(p => !p.activities.length)) throw new Error("Roadmap missed a period");
    const record: Record_ = {
      id,
      userId,
      target: found.target,
      skills: missing.map(g => g.skill),
      phases,
      createdAt: new Date().toISOString(),
    };
    await getStore().set(COLLECTION, id, record);
    return view(record);
  });
}

export async function listRoadmaps(userId: string): Promise<Roadmap[]> {
  const rows = await getStore().list<Record_>(COLLECTION, { where: [["userId", "==", userId]] });
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(view);
}

export async function setActivityDone(userId: string, id: string, activityId: string, done: boolean): Promise<Roadmap> {
  return getStore().transaction(async tx => {
    const record = await tx.get<Record_>(COLLECTION, id);
    if (!record || record.userId !== userId) throw notFound();
    const next: Record_ = {
      ...record,
      phases: record.phases.map(p => ({
        ...p,
        activities: p.activities.map(a => (a.id === activityId ? { ...a, done } : a)),
      })),
    };
    tx.set(COLLECTION, id, next);
    return view(next);
  });
}

export async function deleteRoadmap(userId: string, id: string): Promise<void> {
  const record = await getStore().get<Record_>(COLLECTION, id);
  if (!record || record.userId !== userId) throw notFound();
  await getStore().delete(COLLECTION, id);
}
