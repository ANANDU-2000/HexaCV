/**
 * "Make my CV professional". The person's own CV is never changed: the written
 * version is saved as a second CV, with a record of every step behind it.
 */
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { applyChanges, keptLines, mergeContent, ownWords, resumeSections, toggleLine, type ResumeChange } from "@shared/applications";
import type { ResumeSection } from "@shared/types";
import { protectedProcedure, router, singleFlight } from "../_core/trpc";
import { isAiPaused } from "../apiKeyManager";
import { isEffectivelyPaid } from "../billing/plans";
import * as db from "../db";
import { ApplicationError } from "../applications/store";
import { addNews, cvState, useCv } from "../applications/useCv";
import { patchRule } from "../automation/access";
import { getStore } from "../store";
import { cvLines, writeCv, type CvWriting } from "./writer";
import { isInternship } from "@shared/cvOrder";

export type CvWritingRecord = CvWriting & {
  id: string;
  userId: string;
  /** The person's own CV, and the written copy made from it. */
  sourceResumeId: string;
  resumeId: string;
  sourceHash: string;
  original: ResumeSection[];
  createdAt: string;
};

const COLLECTION = "cvWritings";
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
/** Bump when the writing rules change, so saved results are written again. */
const WRITER_VERSION = 2;

/** The same CV gives the same result, so it is never paid for twice. A new phone number or skill makes it a new CV. */
const contentHash = (sections: ResumeSection[]) =>
  createHash("sha256").update(JSON.stringify([WRITER_VERSION, sections])).digest("hex");

const wording = (sections: ResumeSection[]) =>
  JSON.stringify([mergeContent(sections).header?.jobTitle ?? "", cvLines(sections)]);

/** Swaps one wording for the other line by line, so lines added or edited since stay. Null when none are left. */
export function swapWording(sections: ResumeSection[], change: ResumeChange, from: string[], to: string[]) {
  let swapped = false;
  const swap = (lines: string[]) =>
    lines.map(line => {
      const i = from.indexOf(line);
      if (i < 0 || to[i] === undefined || to[i] === line) return line;
      swapped = true;
      return to[i];
    });
  const result = sections.map(section => {
    const content = { ...section.content };
    if (change.kind === "summary" && content.summary !== undefined) content.summary = swap([content.summary.trim()])[0];
    if (change.kind === "experience" && content.experiences) {
      content.experiences = content.experiences.map(job =>
        job.id === change.itemId ? { ...job, description: swap(job.description ?? []) } : job
      );
    }
    if (change.kind === "project" && content.projects) {
      content.projects = content.projects.map(project =>
        project.id === change.itemId
          ? { ...project, description: swap((project.description ?? "").split("\n")).join("\n") }
          : project
      );
    }
    return { ...section, content };
  });
  return swapped ? result : null;
}

/** A title and summary section exist even when the upload had none. */
function withBasics(sections: ResumeSection[]): ResumeSection[] {
  const content = mergeContent(sections);
  const headline = content.header?.jobTitle?.trim() || content.header?.targetRole?.trim() ||
    content.experiences?.find(e => e.current && !isInternship(e.role))?.role || "";
  const all = sections.some(s => s.type === "summary")
    ? sections
    : [...sections, { id: "summary", type: "summary" as const, order: 1.5, visible: true, content: { summary: "" } }];
  return all.map(section =>
    section.type === "header" && section.content.header
      ? { ...section, content: { ...section.content, header: { ...section.content.header, jobTitle: headline } } }
      : section
  );
}

async function ownResume(userId: string, resumeId: string) {
  const resume = await db.getResume(resumeId);
  if (!resume || resume.userId !== userId || resume.deletedAt) {
    throw new TRPCError({ code: "NOT_FOUND", message: "That CV wasn't found." });
  }
  return resume;
}

const writingsFor = (userId: string) => getStore().list<CvWritingRecord>(COLLECTION, { where: [["userId", "==", userId]] });

/** What the screen needs; the working notes stay on the server. */
const view = ({ id, resumeId, sourceResumeId, changes, questions, reviewed, createdAt }: CvWritingRecord) => ({
  id,
  resumeId,
  sourceResumeId,
  changes,
  questions,
  reviewed,
  createdAt,
});

/** Turns expected failures into the matching tRPC error. */
async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApplicationError) throw new TRPCError({ code: error.code, message: error.message });
    throw error;
  }
}

const line = z.string().trim().max(120);

export const cvRouter = router({
  /** The CV in use, whether a newer one is waiting for a yes, and what still has an older one. */
  state: protectedProcedure.query(({ ctx }) => cvState(ctx.user.id)),

  /** "Use this CV": for new applications, and for every one that hasn't gone. */
  use: protectedProcedure.input(z.object({ resumeId: id })).mutation(({ input, ctx }) => run(() => useCv(ctx.user.id, input.resumeId))),

  /** "Not now": the CV in use stays, and isn't asked about until there is another. */
  keep: protectedProcedure.mutation(async ({ ctx }) => {
    await patchRule(ctx.user.id, { cvAskedAt: new Date().toISOString() });
    return { success: true };
  }),

  /** The answer to "Anything new?". With nothing given, it only notes that they answered. */
  news: protectedProcedure
    .input(z.object({ skills: z.array(line.min(1).max(40)).max(10).optional(), course: z.object({ name: line.min(2), issuer: line, date: line.max(20) }).optional() }))
    .mutation(({ input, ctx }) => run(() => addNews(ctx.user.id, input))),

  newsWeekly: protectedProcedure.input(z.object({ weekly: z.boolean() })).mutation(async ({ input, ctx }) => {
    await patchRule(ctx.user.id, { newsWeekly: input.weekly });
    return { success: true };
  }),

  /** The writing behind a written CV, or behind the latest written copy of an original. */
  writing: protectedProcedure.input(z.object({ resumeId: id })).query(async ({ input, ctx }) => {
    const found = (await writingsFor(ctx.user.id))
      .filter(w => w.resumeId === input.resumeId || w.sourceResumeId === input.resumeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return found ? view(found) : null;
  }),

  write: protectedProcedure.use(singleFlight).input(z.object({ resumeId: id })).mutation(async ({ input, ctx }) => {
    const source = await ownResume(ctx.user.id, input.resumeId);
    const sections = resumeSections(source.content);
    if (!mergeContent(sections).header?.name?.trim()) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Add your name to this CV first." });
    }
    if (!cvLines(sections).some(line => line.original)) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "There isn't enough in this CV to write from yet. Add what you did in a job or project.",
      });
    }

    const sourceHash = contentHash(sections);
    for (const earlier of await writingsFor(ctx.user.id)) {
      // The written copy with its wording untouched is already current; any other CV must match in full.
      const same =
        source.id === earlier.resumeId
          ? wording(sections) === wording(applyChanges(earlier.original, earlier.changes, []))
          : sourceHash === earlier.sourceHash;
      if (!same) continue;
      const copy = await db.getResume(earlier.resumeId);
      if (copy && !copy.deletedAt) return view(earlier);
    }

    if (isAiPaused()) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "AI is temporarily unavailable. Try again shortly." });
    }
    const paid = isEffectivelyPaid(await db.getSubscription(ctx.user.id));
    const original = withBasics(sections);
    let writing: CvWriting;
    try {
      writing = await writeCv(original, { userId: ctx.user.id, planTier: paid ? "paid" : "free" });
    } catch (error) {
      const message = (error as Error).message;
      console.warn("[cv] writing failed:", message);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: /quota/i.test(message) ? message : "The writing didn't finish. Your CV is saved as it was; try again.",
      });
    }

    const name = mergeContent(original).header?.name?.trim() ?? "My";
    const copy = await db.createResume({
      id: nanoid(),
      userId: ctx.user.id,
      title: `${name} - Professional CV`.slice(0, 200),
      templateId: source.templateId,
      content: JSON.stringify({ sections: applyChanges(original, writing.changes, []) }),
      jobDescriptionId: null,
    });
    const record: CvWritingRecord = {
      ...writing,
      id: nanoid(),
      userId: ctx.user.id,
      sourceResumeId: source.id,
      resumeId: copy.id,
      sourceHash,
      original,
      createdAt: new Date().toISOString(),
    };
    await getStore().set(COLLECTION, record.id, record);
    return view(record);
  }),

  /** Keep a rewrite, or go back to the person's own words. Other edits are left alone. */
  choose: protectedProcedure
    .input(z.object({ writingId: id, changeId: z.string().max(120), accepted: z.boolean(), line: z.number().int().min(0).max(200).optional() }))
    .mutation(async ({ input, ctx }) => {
      const record = await getStore().get<CvWritingRecord>(COLLECTION, input.writingId);
      if (!record || record.userId !== ctx.user.id) throw new TRPCError({ code: "NOT_FOUND", message: "Not found." });
      const change = record.changes.find(c => c.id === input.changeId);
      if (!change) throw new TRPCError({ code: "NOT_FOUND", message: "Not found." });
      const copy = await ownResume(ctx.user.id, record.resumeId);
      let next: ResumeChange;
      if (input.line === undefined) {
        const { own: _, ...rest } = change;
        next = { ...rest, accepted: input.accepted };
      } else {
        if (change.after[input.line] === undefined) throw new TRPCError({ code: "NOT_FOUND", message: "Not found." });
        next = ownWords(change, input.line) === input.accepted ? toggleLine(change, input.line) : change;
      }
      const [from, to] = [keptLines(change), keptLines(next)];
      if (JSON.stringify(from) === JSON.stringify(to)) return view(record);
      const sections = swapWording(resumeSections(copy.content), change, from, to);
      if (!sections) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "You've edited these lines since. Change them in the editor." });
      }
      await db.updateResume(copy.id, ctx.user.id, { content: JSON.stringify({ sections }) });
      const changes = record.changes.map(c => (c.id === change.id ? next : c));
      await getStore().set(COLLECTION, record.id, { ...record, changes });
      return view({ ...record, changes });
    }),
});
