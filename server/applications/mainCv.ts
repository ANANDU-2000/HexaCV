/** The CV to start from: the one chosen for Auto Apply, else their latest real one. */
import { isSampleCv, resumeSections } from "@shared/applications";
import { detailsFrom, type Details } from "@shared/details";
import { getRule } from "../automation/access";
import * as db from "../db";
import type { ResumeRecord } from "../db";
import { getProfile } from "../jobs/profile";
import { getStore } from "../store";

export async function mainResume(userId: string) {
  const [rule, resumes] = await Promise.all([getRule(userId), db.listResumes(userId)]);
  return pickMain(rule.resumeId, resumes);
}

/** The list comes newest first. A version made for one job, or the sample, is the last resort. */
export const pickMain = (chosen: string, resumes: ResumeRecord[]) =>
  resumes.find(r => r.id === chosen) ??
  resumes.find(r => !r.tailored && !isSampleCv(resumeSections(r.content))) ??
  resumes[0] ??
  null;

/** Everything known about them, with what they saved themselves first. */
export async function getDetails(userId: string): Promise<Details> {
  const [person, cv, profile] = await Promise.all([
    getStore().get<{ details?: Details }>("cloudPeople", userId),
    mainResume(userId),
    getProfile(userId),
  ]);
  return detailsFrom(cv ? resumeSections(cv.content) : [], person?.details ?? {}, profile.yearsExperience);
}
