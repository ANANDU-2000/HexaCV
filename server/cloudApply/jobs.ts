/** One form waiting for our own browser. It is given out once, to whoever holds its pass. */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getFirebaseApp } from "../_core/firebaseAdmin";
import { formUrl, isFormHost, type FormProgress } from "@shared/cloudApply";
import { getStore } from "../store";
import type { RunInput } from "./form";
import type { RunTask } from "./own";

const JOBS = "cloudJobs";
/** Not taken by then: it can't be taken any more. */
export const WAITING_MS = 100_000;
/** Taken and no answer by then: it was lost. */
export const CLAIMED_MS = 300_000;

type JobRun = {
  id: string;
  runId: string;
  userId: string;
  tokenHash: string;
  state: "waiting" | "claimed" | "closed";
  createdAt: string;
  claimedAt: string | null;
  /** What our browser last said it was doing. */
  progress?: FormProgress;
  /** Cleared when it is taken. */
  input: (Omit<RunInput, "cv"> & { cv: string }) | null;
};

export type StartTask = RunTask & { runId: string };
export type Start = (task: StartTask) => Promise<void>;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const holds = (job: JobRun | null, token: string): job is JobRun => !!job && timingSafeEqual(Buffer.from(job.tokenHash), Buffer.from(hash(token)));

/** Where our browser reaches this server. */
const serverUrl = () =>
  process.env.K_SERVICE ? `https://asia-south1-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/api` : `http://127.0.0.1:${process.env.PORT || 3000}`;

export async function createJob(id: string, userId: string, input: RunInput, now: Date): Promise<StartTask> {
  const token = randomBytes(32).toString("base64url");
  const runId = randomBytes(8).toString("hex");
  const job: JobRun = {
    id, runId, userId, tokenHash: hash(token), state: "waiting", createdAt: now.toISOString(), claimedAt: null,
    input: { ...input, cv: input.cv.toString("base64") },
  };
  await getStore().set(JOBS, id, job);
  return { url: serverUrl(), job: id, token, runId };
}

/** Changes a job in one step, so two askers can't both have it. */
const change = (id: string, allowed: (job: JobRun | null) => job is JobRun, patch: Partial<JobRun>) =>
  getStore().transaction(async tx => {
    const job = await tx.get<JobRun>(JOBS, id);
    if (!allowed(job)) return null;
    tx.set(JOBS, id, { ...job, input: null, ...patch });
    return job;
  });

export async function claimJob(id: string, token: string, now: Date) {
  const fresh = (job: JobRun | null): job is JobRun => holds(job, token) && job.state === "waiting" && now.getTime() - Date.parse(job.createdAt) < WAITING_MS;
  return (await change(id, fresh, { state: "claimed", claimedAt: now.toISOString() }))?.input ?? null;
}

/** Kept only while the job is running, so a late one never shows after the answer. */
export const noteStep = (id: string, token: string, progress: FormProgress) =>
  change(id, (job): job is JobRun => holds(job, token) && job.state === "claimed", { progress });

export const closeJob = (id: string, token: string) =>
  change(id, (job): job is JobRun => holds(job, token) && job.state === "claimed", { state: "closed" });

/** False when our browser already has it. */
export const cancelJob = async (id: string, runId: string) =>
  !!(await change(id, (job): job is JobRun => job?.runId === runId && job.state === "waiting", { state: "closed" }));

export async function getJobRun(id: string, runId: string) {
  const job = await getStore().get<JobRun>(JOBS, id);
  return job?.runId === runId ? job : null;
}

export const forgetJob = (id: string) => getStore().delete(JOBS, id);

/** Made-up employers on a developer's own computer, set for one run. Then no real form can be opened. Never on Google Cloud. */
const practiceSite = process.env.K_SERVICE ? "" : (process.env.PRACTICE_FORMS ?? "");
export const fillableUrl = (url: string | null | undefined) => (practiceSite ? (url?.startsWith(`${practiceSite}/`) ? url : null) : formUrl(url));

/** Hands the job to our browser: through the queue on Google Cloud, in this process on a developer's computer. */
export const enqueue: Start = async ({ runId: _, ...task }) => {
  if (!process.env.K_SERVICE) {
    const [{ runTask, LAUNCH }, { default: puppeteer }] = await Promise.all([import("./own"), import("puppeteer-core")]);
    const allowed = practiceSite ? (host: string) => host === new URL(practiceSite).hostname : isFormHost;
    void runTask(task, () => puppeteer.launch({ ...LAUNCH, channel: "chrome" }), allowed).catch(error => console.warn("[browser]", error.message));
    return;
  }
  const { getFunctions } = await import("firebase-admin/functions");
  await getFunctions(getFirebaseApp()).taskQueue<RunTask>("locations/asia-south1/functions/fillForm").enqueue(task, { dispatchDeadlineSeconds: 300 });
};
