/** Which jobs qualify for this person, from the job list and their own posts. */
import type { AutomationSettings } from "@shared/automation";
import { freshnessOf } from "@shared/freshness";
import type { HiringPost } from "@shared/hiring";
import type { CareerProfile, JobSummary } from "@shared/jobs";
import { blockers } from "@shared/matching";
import { checkJob, matchingRole, nearRole } from "@shared/recommend";
import { workRestriction } from "@shared/workRules";
import { listPosts } from "../hiring/posts";
import { confirmedIds, contactId } from "./contacts";
import { roleKey } from "./queue";
import { getProfile } from "../jobs/profile";
import { publicSummary } from "../jobs/search";
import { readIndex } from "../jobs/jobIndex";

export type Candidate = {
  jobId: string | null;
  postId: string | null;
  title: string;
  company: string;
  /** Null when the only way in is a website. */
  to: string | null;
  /** The listing only names the address, so the person says yes once before it is used. */
  confirm?: boolean;
  /** Close to a target role rather than matching its words. */
  close?: boolean;
  applyUrl: string;
  postedAt: string | null;
  reasons: string[];
};

export function postAsJob(post: HiringPost): JobSummary {
  return {
    id: post.id,
    title: post.title,
    company: post.company,
    location: post.location,
    cities: post.cities,
    workMode: post.workMode,
    level: post.level,
    minYears: post.minYears,
    isTech: true,
    skills: post.skills,
    employmentType: null,
    salary: post.salary || null,
    postedAt: post.postedOn,
    source: "lever",
    publisher: null,
    applyUrl: post.applyUrl,
    workRule: workRestriction(post.text),
    firstSeenAt: post.createdAt,
    lastSeenAt: post.createdAt,
  };
}

/** True once the post's own closing date has gone by. */
export function deadlinePassed(deadline: string, now: Date): boolean {
  const at = Date.parse(deadline);
  // Open through the end of the named day.
  return !Number.isNaN(at) && at + 86_400_000 < now.getTime();
}

/** Why the job suits this person, or null when anything rules it out. */
export function qualifies(job: JobSummary, profile: CareerProfile, chosenByThem: boolean): string[] | null {
  const match = checkJob(job, profile);
  if (blockers(match).length) return null;
  // Someone who only wants remote work is not sent to a job that doesn't say it is.
  if (profile.workModes.length === 1 && profile.workModes[0] === "remote" && job.workMode !== "remote") return null;
  const role = matchingRole(job.title, profile.targetRoles);
  const near = role ? null : nearRole(job, profile, match.matched);
  if (!chosenByThem && (profile.targetRoles.length ? !role && !near : match.matched.length < 2)) return null;
  return [
    ...(chosenByThem ? ["You added this post"] : []),
    ...(role ? [`Matches your target role "${role}"`] : []),
    ...(near ? [`Entry-level job close to your target role "${near}"`] : []),
    ...(match.matched.length ? [`Names ${match.matched.join(", ")}, which you list`] : []),
    ...match.checks.filter(c => c.status === "meets").map(c => c.detail),
  ];
}

/** Sends by itself, then waits for a yes, then website only. */
const readiness = (c: Candidate) => (!c.to ? 0 : c.confirm ? 1 : 2);

export async function findCandidates(userId: string, settings: AutomationSettings, now: Date): Promise<Candidate[]> {
  const [profile, posts, index, confirmed] = await Promise.all([getProfile(userId), listPosts(userId), readIndex(), confirmedIds(userId)]);
  const tooOld = (postedAt: string | null) => (freshnessOf(postedAt, now).ageDays ?? 0) > settings.maxAgeDays;

  const own: Candidate[] = [];
  for (const post of posts) {
    if (deadlinePassed(post.deadline, now) || (post.postedOn && tooOld(post.postedOn))) continue;
    const reasons = qualifies(postAsJob(post), profile, true);
    if (!reasons) continue;
    const { title, company, email: to, applyUrl, postedOn: postedAt, id } = post;
    own.push({ jobId: null, postId: id, title, company, to, applyUrl, postedAt, reasons });
  }

  const listed: Candidate[] = [];
  for (const entry of index.entries) {
    // A listing with no publication date can't be shown to be current.
    if (entry.hidden || !entry.postedAt || tooOld(entry.postedAt) || deadlinePassed(entry.closesAt ?? "", now)) continue;
    const reasons = qualifies(publicSummary(entry), profile, false);
    if (!reasons) continue;
    const { id, title, company, applyUrl, postedAt, source, walkIn } = entry;
    const to = entry.applyEmail ?? null;
    const confirm = !!to && entry.emailBasis === "contact" && !confirmed.has(contactId(userId, { company, source, email: to }));
    if (walkIn) reasons.unshift("Walk-in drive: attend in person");
    const close = !!profile.targetRoles.length && !matchingRole(title, profile.targetRoles);
    listed.push({ jobId: id, postId: null, title, company, to, confirm, close, applyUrl, postedAt, reasons });
  }
  listed.sort((a, b) => b.postedAt!.localeCompare(a.postedAt!));

  const seen = new Set<string>();
  return [...own, ...listed]
    .filter(c => !seen.has(roleKey(c)) && !!seen.add(roleKey(c)))
    .sort((a, b) => readiness(b) - readiness(a) || Number(!!a.close) - Number(!!b.close));
}
