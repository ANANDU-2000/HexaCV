/** Which jobs qualify for this person, from the job list and their own posts. */
import type { AutomationSettings, LeftOut, LeftReason } from "@shared/automation";
import { freshnessOf } from "@shared/freshness";
import type { HiringPost } from "@shared/hiring";
import { CITIES, isDirectAts, type CareerProfile, type JobSourceType, type JobSummary } from "@shared/jobs";
import { blockers, matchJob } from "@shared/matching";
import { checkJob, matchingRole, nearRole, otherName, related } from "@shared/recommend";
import { suggestRoles } from "@shared/roles";
import { workRestriction } from "@shared/workRules";
import { listApplications } from "../applications/store";
import { listPosts } from "../hiring/posts";
import { confirmedIds, contactId } from "./contacts";
import { listItems, roleKey } from "./queue";
import { picksOf } from "./picks";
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
  /** The words the address came with. */
  note?: string | null;
  postedAt: string | null;
  reasons: string[];
  /** Nothing left to ask: the person said yes to it, or its email is already queued or sent. */
  picked?: boolean;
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
  const other = role ? null : otherName(job, profile, match.matched);
  const near = role || other ? null : nearRole(job, profile, match.matched);
  if (!chosenByThem && (profile.targetRoles.length ? !role && !other && !near : match.matched.length < 2)) return null;
  return [
    ...(chosenByThem ? ["You added this post"] : []),
    ...(role ? [`Matches your target role "${role}"`] : []),
    ...(other ? [`Same kind of work as your target role "${other}"`] : []),
    ...(near ? [`Entry-level job close to your target role "${near}"`] : []),
    ...(match.matched.length ? [`Names ${match.matched.join(", ")}, which you list`] : []),
    ...match.checks.filter(c => c.status === "meets").map(c => c.detail),
  ];
}

/** Sends by itself, then waits for a yes, then website only. */
const readiness = (c: Candidate) => (!c.to ? 0 : c.confirm ? 1 : 2);

/** The one reason shown for a related job that didn't qualify. */
function whyNot(job: JobSummary, profile: CareerProfile, chosenByThem: boolean): Omit<LeftOut, "jobId" | "postId" | "title" | "company"> | null {
  const match = checkJob(job, profile);
  if (!chosenByThem && !related(job, profile, match.matched)) return null;
  const ruled = new Set(blockers(match).map(check => check.label));
  if (profile.workModes.length === 1 && profile.workModes[0] === "remote" && job.workMode !== "remote") ruled.add("Work mode");
  const reason: LeftReason = ruled.has("Work permit")
    ? "permit"
    : ruled.has("Experience") || ruled.has("Level")
      ? "experience"
      : ruled.has("Location") || ruled.has("Work mode")
        ? "place"
        : ruled.has("Company")
          ? "company"
          : ruled.size
            ? "preference"
            : "role";
  // A profile holds five job names.
  if (reason === "role" && profile.targetRoles.length < 5) {
    // A job name close to theirs that would let this one in.
    const wouldRole = suggestRoles(profile.targetRoles, profile.skills, 30).filter(
      role => !profile.targetRoles.includes(role) && matchingRole(job.title, [role]) && qualifies(job, { ...profile, targetRoles: [role] }, chosenByThem)
    );
    return { reason, ...(wouldRole.length && { wouldRole }) };
  }
  if (reason !== "place" || ruled.size !== 1 || !ruled.has("Location")) return { reason };
  const wouldFit = CITIES.filter(
    city => job.cities.includes(city) && qualifies(job, { ...profile, cities: [...profile.cities, city] }, chosenByThem)
  );
  return { reason, ...(wouldFit.length && { wouldFit }) };
}

/**
 * A company's own board and the IT parks drop a job when it closes, and each is
 * read every few hours, so one still listed there is open though it is older.
 */
const STILL_LISTED_DAYS = 30;
const listedDays = (source: JobSourceType, limit: number) =>
  isDirectAts(source) || source === "technopark" || source === "infopark" ? Math.max(limit, STILL_LISTED_DAYS) : limit;

/** Every current listing in the person's line of work: the ones that qualify, and why the rest don't. */
export async function sortJobs(userId: string, settings: AutomationSettings, now: Date) {
  const [profile, posts, index, confirmed] = await Promise.all([getProfile(userId), listPosts(userId), readIndex(), confirmedIds(userId)]);
  const olderThan = (days: number, postedAt: string | null) => (freshnessOf(postedAt, now).ageDays ?? 0) > days;
  const tooOld = (postedAt: string | null) => olderThan(settings.maxAgeDays, postedAt);
  const leftOut: LeftOut[] = [];

  const own: Candidate[] = [];
  for (const post of posts) {
    if (deadlinePassed(post.deadline, now) || (post.postedOn && tooOld(post.postedOn))) continue;
    const job = postAsJob(post);
    const { title, company, email: to, applyUrl, postedOn: postedAt, id } = post;
    const reasons = qualifies(job, profile, true);
    if (reasons) own.push({ jobId: null, postId: id, title, company, to, applyUrl, postedAt, reasons });
    else leftOut.push({ jobId: null, postId: id, title, company, ...whyNot(job, profile, true)! });
  }

  const listed: Candidate[] = [];
  for (const entry of index.entries) {
    // A listing with no publication date can't be shown to be current.
    if (entry.hidden || entry.country || !entry.postedAt || olderThan(listedDays(entry.source, settings.maxAgeDays), entry.postedAt) || deadlinePassed(entry.closesAt ?? "", now)) continue;
    const job = publicSummary(entry);
    const reasons = qualifies(job, profile, false);
    const { id, title, company, applyUrl, postedAt, source, walkIn, emailNote: note } = entry;
    if (!reasons) {
      const why = whyNot(job, profile, false);
      if (why) leftOut.push({ jobId: id, postId: null, title, company, ...why });
      continue;
    }
    const to = entry.applyEmail ?? null;
    const confirm = !!to && entry.emailBasis === "contact" && !confirmed.has(contactId(userId, { company, source, email: to }));
    if (walkIn) reasons.unshift("Walk-in drive: attend in person");
    const close = !!profile.targetRoles.length && !matchingRole(title, profile.targetRoles);
    listed.push({ jobId: id, postId: null, title, company, to, confirm, close, applyUrl, note, postedAt, reasons });
  }
  listed.sort((a, b) => b.postedAt!.localeCompare(a.postedAt!));

  const seen = new Set<string>();
  const first = (c: { company: string; title: string }) => !seen.has(roleKey(c)) && !!seen.add(roleKey(c));
  const candidates = [...own, ...listed]
    .filter(first)
    .sort((a, b) => readiness(b) - readiness(a) || Number(!!a.close) - Number(!!b.close));
  return { candidates, leftOut: leftOut.filter(first) };
}

export const findCandidates = async (userId: string, settings: AutomationSettings, now: Date) =>
  (await sortJobs(userId, settings, now)).candidates;

export const APPLIED = ["applied", "replied", "interview", "offer", "rejected", "withdrawn"];

/**
 * What the person sees: the jobs they can apply to and the ones left out.
 * A role they applied to elsewhere, or said no to, counts as left out.
 */
export async function reviewJobs(userId: string, settings: AutomationSettings, now: Date) {
  const [{ candidates, leftOut }, picks, items, applications] = await Promise.all([
    sortJobs(userId, settings, now),
    picksOf(userId),
    listItems(userId),
    listApplications(userId),
  ]);
  const handled = new Set(items.filter(i => i.status !== "cancelled").map(roleKey));
  const declined = new Set(items.filter(i => i.status === "cancelled" && i.byPerson).map(roleKey));
  const applied = new Set(applications.filter(a => APPLIED.includes(a.status)).map(roleKey));

  const matched: Candidate[] = [];
  for (const candidate of candidates) {
    const key = roleKey(candidate);
    const reason: LeftReason | null = handled.has(key) ? null : declined.has(key) || picks.get(key) === false ? "declined" : applied.has(key) ? "applied" : null;
    if (!reason) matched.push(picks.get(key) || handled.has(key) ? { ...candidate, picked: true } : candidate);
    else {
      const { jobId, postId, title, company } = candidate;
      leftOut.push({ jobId, postId, title, company, reason });
    }
  }
  return { matched, leftOut };
}
