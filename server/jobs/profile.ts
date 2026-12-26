/** Career profile and saved jobs: one person's data, always keyed by their id. */
import { EMPTY_PROFILE, type CareerProfile, type JobSummary } from "@shared/jobs";
import { canonicalSkill, extractSkills } from "@shared/skills";
import { resumeSections } from "@shared/applications";
import { fillBlanks, suggestProfile } from "@shared/suggestProfile";
import * as db from "../db";
import { getStore } from "../store";
import { getJob } from "./search";

const PROFILES = "careerProfiles";
const SAVED = "savedJobs";
export const MAX_SAVED = 200;

const unique = (values: string[]) => {
  const seen = new Set<string>();
  return values
    .map(v => v.trim())
    .filter(v => v && !seen.has(v.toLowerCase()) && !!seen.add(v.toLowerCase()));
};

export async function getProfile(userId: string): Promise<CareerProfile> {
  const saved = await getStore().get<CareerProfile & { userId: string }>(PROFILES, userId);
  if (!saved) return { ...EMPTY_PROFILE };
  const { userId: _, ...profile } = saved;
  return { ...EMPTY_PROFILE, ...profile };
}

export async function saveProfile(
  userId: string,
  input: Omit<CareerProfile, "updatedAt">
): Promise<CareerProfile> {
  const profile: CareerProfile = {
    ...input,
    headline: input.headline.trim(),
    skills: unique(input.skills.map(canonicalSkill)),
    targetRoles: unique(input.targetRoles),
    cities: unique(input.cities),
    excludedCompanies: unique(input.excludedCompanies),
    updatedAt: new Date().toISOString(),
  };
  await getStore().set(PROFILES, userId, { ...profile, userId });
  return profile;
}

/** Fills the blank job preferences from a CV, so they aren't typed twice. Never blocks the caller. */
export async function fillProfileFromCv(userId: string, content: string): Promise<void> {
  try {
    const next = fillBlanks(await getProfile(userId), suggestProfile(resumeSections(content)));
    if (next) await saveProfile(userId, next);
  } catch (error) {
    console.warn("[profile] could not read the CV:", (error as Error).message);
  }
}

function stringsIn(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (value && typeof value === "object") Object.values(value).forEach(v => stringsIn(v, out));
  return out;
}

/** Skills named in the latest resume, for the person to review before saving. */
export async function skillsFromLatestResume(userId: string) {
  const [resume] = await db.listResumes(userId);
  if (!resume) return null;
  let content: unknown = resume.content;
  try {
    content = JSON.parse(resume.content);
  } catch {
    // Older drafts may be plain text.
  }
  return { resumeTitle: resume.title, skills: extractSkills(stringsIn(content).join("\n")) };
}

type SavedRecord = {
  userId: string;
  jobId: string;
  savedAt: string;
  /** Kept so a saved job still shows after it closes. */
  title: string;
  company: string;
  location: string;
  applyUrl: string;
};

export type SavedJob = Omit<SavedRecord, "userId"> & { open: boolean };

const savedId = (userId: string, jobId: string) => `${userId}_${jobId}`;

export async function saveJob(userId: string, jobId: string): Promise<boolean> {
  const store = getStore();
  const job = await getJob(jobId);
  if (!job) return false;
  const existing = await store.get(SAVED, savedId(userId, jobId));
  if (existing) return true;
  if ((await store.count(SAVED, [["userId", "==", userId]])) >= MAX_SAVED) {
    throw new Error(`You can save up to ${MAX_SAVED} jobs. Remove some first.`);
  }
  const { title, company, location, applyUrl }: JobSummary = job;
  await store.set(SAVED, savedId(userId, jobId), {
    userId,
    jobId,
    savedAt: new Date().toISOString(),
    title,
    company,
    location,
    applyUrl,
  } satisfies SavedRecord);
  return true;
}

export async function unsaveJob(userId: string, jobId: string): Promise<void> {
  await getStore().delete(SAVED, savedId(userId, jobId));
}

export async function isSaved(userId: string, jobId: string): Promise<boolean> {
  return !!(await getStore().get(SAVED, savedId(userId, jobId)));
}

export async function listSavedJobs(userId: string): Promise<SavedJob[]> {
  const rows = await getStore().list<SavedRecord>(SAVED, { where: [["userId", "==", userId]] });
  rows.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return Promise.all(
    rows.map(async ({ userId: _, ...row }) => ({
      ...row,
      open: (await getJob(row.jobId))?.status === "open",
    }))
  );
}
