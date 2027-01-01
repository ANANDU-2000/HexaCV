/** The CV to start from: the one chosen for Auto Apply, else the latest. */
import { resumeSections } from "@shared/applications";
import { detailsFrom, type Details } from "@shared/details";
import { getRule } from "../automation/access";
import * as db from "../db";
import { getProfile } from "../jobs/profile";
import { getStore } from "../store";

export async function mainResume(userId: string) {
  const [rule, resumes] = await Promise.all([getRule(userId), db.listResumes(userId)]);
  // The list comes newest first.
  return resumes.find(r => r.id === rule.resumeId) ?? resumes[0] ?? null;
}

/** Everything known about them, with what they saved themselves first. */
export async function getDetails(userId: string): Promise<Details> {
  const [person, cv, profile] = await Promise.all([
    getStore().get<{ details?: Details }>("cloudPeople", userId),
    mainResume(userId),
    getProfile(userId),
  ]);
  return detailsFrom(cv ? resumeSections(cv.content) : [], person?.details ?? {}, profile.yearsExperience);
}
