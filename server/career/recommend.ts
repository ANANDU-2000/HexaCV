/** Recommendations and gaps for one person, from their records and the job index. No AI. */
import { jobGaps, roleGaps, type Gap } from "@shared/gaps";
import type { CareerProfile } from "@shared/jobs";
import { educationCheck, matchingRole, rankJobs } from "@shared/recommend";
import { canonicalSkill } from "@shared/skills";
import { readIndex } from "../jobs/jobIndex";
import { getProfile, skillsFromLatestResume } from "../jobs/profile";
import { getJob, publicSummary } from "../jobs/search";

export type Basis = "profile" | "resume" | "none";

/** The saved profile, with skills from the latest resume when it lists none. */
export async function profileForMatching(userId: string): Promise<{ profile: CareerProfile; basis: Basis }> {
  const profile = await getProfile(userId);
  if (profile.skills.length) return { profile, basis: "profile" };
  const fromResume = (await skillsFromLatestResume(userId))?.skills ?? [];
  if (fromResume.length) return { profile: { ...profile, skills: fromResume }, basis: "resume" };
  return { profile, basis: profile.targetRoles.length ? "profile" : "none" };
}

const openJobs = async () => (await readIndex()).entries.filter(e => !e.hidden && !e.country).map(publicSummary);

export async function recommendations(userId: string) {
  const { profile, basis } = await profileForMatching(userId);
  const ranked = rankJobs(await openJobs(), profile);
  const items = await Promise.all(
    ranked.map(async item => {
      const detail = await getJob(item.job.id);
      if (!detail) return null;
      const education = educationCheck(detail.description, profile.education);
      if (education) item.match.checks.push(education);
      return item;
    })
  );
  return { basis, items: items.filter(item => item !== null) };
}

export type GapTarget = { jobId: string } | { role: string };

export async function gapsFor(userId: string, target: GapTarget): Promise<{ target: string; gaps: Gap[]; listings: number }> {
  const { profile } = await profileForMatching(userId);
  const mine = profile.skills.map(canonicalSkill);
  if ("jobId" in target) {
    const job = await getJob(target.jobId);
    if (!job) return { target: "", gaps: [], listings: 0 };
    return { target: `${job.title} at ${job.company}`, gaps: jobGaps(job, mine), listings: 1 };
  }
  const jobs = (await openJobs()).filter(job => matchingRole(job.title, [target.role]));
  return { target: target.role, gaps: jobs.length ? roleGaps(jobs, mine) : [], listings: jobs.length };
}
