/** Applications belong to one person; every read checks who is asking. */
import { randomUUID } from "crypto";
import {
  mergeContent,
  resumeSections,
  type Application,
  type ApplicationJob,
  type ApplicationSummary,
} from "@shared/applications";
import { resumeHasRealContent } from "../contentValidation";
import * as db from "../db";
import { getPost } from "../hiring/posts";
import { getJob } from "../jobs/search";
import { getStore } from "../store";

const COLLECTION = "applications";
export const MAX_APPLICATIONS = 3000;

export type ApplicationRecord = Application & {
  userId: string;
  /** Set while a draft is being written, so two can't run at once. */
  draftingUntil: number | null;
  /** HexaCV failed to write it for Auto Apply, so the person writing it by hand pays no credit. */
  freeRetry?: boolean;
};

/** One application per person per listed job. */
export const jobApplicationId = (userId: string, jobId: string) => `${userId}_${jobId}`;
export const postApplicationId = (userId: string, postId: string) => `${userId}_p${postId}`;

export class ApplicationError extends Error {
  constructor(
    readonly code: "NOT_FOUND" | "PRECONDITION_FAILED" | "PAYMENT_REQUIRED" | "INTERNAL_SERVER_ERROR",
    message: string
  ) {
    super(message);
  }
}

export async function getApplication(userId: string, id: string): Promise<ApplicationRecord> {
  const record = await getStore().get<ApplicationRecord>(COLLECTION, id);
  if (!record || record.userId !== userId) throw new ApplicationError("NOT_FOUND", "Application not found.");
  return record;
}

export async function findApplicationForJob(userId: string, jobId: string): Promise<string | null> {
  const id = jobApplicationId(userId, jobId);
  return (await getStore().get(COLLECTION, id)) ? id : null;
}

export async function createApplication(
  userId: string,
  input: { resumeId: string } & ({ jobId: string } | { postId: string } | { job: ApplicationJob })
): Promise<string> {
  const store = getStore();
  let id: string;
  let jobId: string | null = null;
  let job: ApplicationJob;

  if ("jobId" in input) {
    jobId = input.jobId;
    id = jobApplicationId(userId, jobId);
    // Starting again opens what is already there.
    if (await store.get(COLLECTION, id)) return id;
    const listed = await getJob(jobId);
    if (!listed) throw new ApplicationError("NOT_FOUND", "That job is no longer available.");
    const { title, company, location, applyUrl, description } = listed;
    job = { title, company, location, applyUrl, description };
  } else if ("postId" in input) {
    id = postApplicationId(userId, input.postId);
    if (await store.get(COLLECTION, id)) return id;
    const post = await getPost(userId, input.postId);
    if (!post) throw new ApplicationError("NOT_FOUND", "That hiring post was deleted.");
    const { title, company, location, text } = post;
    job = { title, company, location, applyUrl: post.applyUrl || null, description: text };
  } else {
    id = `${userId}_m${randomUUID().replace(/-/g, "")}`;
    job = input.job;
  }

  const resume = await db.getResume(input.resumeId);
  if (!resume || resume.userId !== userId || resume.deletedAt) {
    throw new ApplicationError("NOT_FOUND", "Resume not found.");
  }
  const sections = resumeSections(resume.content);
  if (!resumeHasRealContent(mergeContent(sections))) {
    throw new ApplicationError("PRECONDITION_FAILED", "That resume is empty. Add to it first.");
  }
  if ((await store.count(COLLECTION, [["userId", "==", userId]])) >= MAX_APPLICATIONS) {
    throw new ApplicationError(
      "PRECONDITION_FAILED",
      `You can keep up to ${MAX_APPLICATIONS} applications. Delete some first.`
    );
  }

  const now = new Date().toISOString();
  await store.set(COLLECTION, id, {
    id,
    userId,
    jobId,
    job,
    resumeId: resume.id,
    resumeTitle: resume.title,
    templateId: resume.templateId,
    sections,
    status: "draft",
    changes: [],
    coverLetter: "",
    answers: [],
    draftedAt: null,
    draftCount: 0,
    notes: "",
    followUpDate: null,
    appliedAt: null,
    interviewAt: null,
    outcomeNote: "",
    createdAt: now,
    updatedAt: now,
    draftingUntil: null,
  } satisfies ApplicationRecord);
  return id;
}

/** The same data written the same way, whatever order a database returns it in. */
export const stable = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(stable).join(",")}]`
    : value && typeof value === "object"
      ? `{${Object.entries(value)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
          .join(",")}}`
      : JSON.stringify(value) ?? "";

/** The CV an application should go with: the one picked for it while that exists, else the main one. */
export async function cvFor(app: ApplicationRecord, mainId: string): Promise<string> {
  if (!app.ownCv) return mainId;
  const own = await db.getResume(app.resumeId);
  return own && own.userId === app.userId && !own.deletedAt ? own.id : mainId;
}

export const differs = (app: ApplicationRecord, resume: db.ResumeRecord) =>
  stable(resumeSections(resume.content)) !== stable(app.sections);

/** True when the application was written from a CV that has since changed, or another one. */
export async function cvChanged(app: ApplicationRecord, resumeId: string): Promise<boolean> {
  const resume = await db.getResume(resumeId);
  return !resume || resume.userId !== app.userId || !!resume.deletedAt || differs(app, resume);
}

/** Starts the writing again from the CV as it is now. Status, notes and the person's own wording are kept. */
export async function refreshFromCv(userId: string, id: string, resumeId: string): Promise<ApplicationRecord> {
  const resume = await db.getResume(resumeId);
  if (!resume || resume.userId !== userId || resume.deletedAt) {
    throw new ApplicationError("NOT_FOUND", "Resume not found.");
  }
  return patchApplication(userId, id, app => ({
    resumeId: resume.id,
    resumeTitle: resume.title,
    templateId: resume.templateId,
    sections: resumeSections(resume.content),
    changes: [],
    ...(!app.ownLetter && { coverLetter: "", answers: [] }),
    draftedAt: null,
    draftingUntil: null,
    email: app.email?.edited ? app.email : null,
    unchecked: false,
  }));
}

export async function patchApplication(
  userId: string,
  id: string,
  patch: (current: ApplicationRecord) => Partial<ApplicationRecord>
): Promise<ApplicationRecord> {
  return getStore().transaction(async tx => {
    const current = await tx.get<ApplicationRecord>(COLLECTION, id);
    if (!current || current.userId !== userId) {
      throw new ApplicationError("NOT_FOUND", "Application not found.");
    }
    const next = { ...current, ...patch(current), updatedAt: new Date().toISOString() };
    tx.set(COLLECTION, id, next);
    return next;
  });
}

export async function listApplications(userId: string): Promise<ApplicationSummary[]> {
  const rows = await getStore().list<ApplicationRecord>(COLLECTION, {
    where: [["userId", "==", userId]],
    // Each holds a whole CV and job text, which a list of thousands must not read.
    fields: ["id", "status", "followUpDate", "appliedAt", "interviewAt", "updatedAt", "delivery", "job.title", "job.company", "job.location", "resumeTitle", "draftedAt", "email.subject"],
  });
  return rows
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ id, status, followUpDate, appliedAt, interviewAt, updatedAt, delivery, job, resumeTitle, draftedAt, email }) => ({
      id,
      delivery: delivery ?? null,
      status,
      followUpDate,
      appliedAt,
      interviewAt: interviewAt ?? null,
      updatedAt,
      title: job.title,
      company: job.company,
      location: job.location,
      cv: resumeTitle,
      fitted: !!draftedAt,
      subject: email?.subject ?? null,
    }));
}

export async function removeApplication(userId: string, id: string): Promise<void> {
  await getApplication(userId, id);
  await getStore().delete(COLLECTION, id);
}
