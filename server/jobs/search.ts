/** Filtering, sorting and paging over the job index. */
import type { CareerProfile, JobDetail, JobMatch, JobSummary, WorkMode } from "@shared/jobs";
import { blockers, canMatch, compareMatches, matchJob } from "@shared/matching";
import { matchingRole, namesAnotherTech, related } from "@shared/recommend";
import { normalizeRole } from "@shared/roles";
import { getStore } from "../store";
import { getBlockedJobs } from "./blocked";
import { readIndex, type IndexEntry } from "./jobIndex";

export const PAGE_SIZE = 20;

export type JobFilters = {
  q?: string;
  /** Jobs in India unless the Gulf is asked for. */
  place?: "india" | "gulf";
  city?: string;
  workMode?: Exclude<WorkMode, "unknown">;
  /** Hide senior roles and ones asking for more than two years. */
  earlyCareer?: boolean;
  techOnly?: boolean;
  /** Most years a listing may ask for. A listing that doesn't say stays. */
  maxYears?: number;
  /** Only listings that name their pay. */
  statesPay?: boolean;
  postedWithinDays?: number;
  /** Only jobs in the person's line of work that their level and years don't rule out. */
  suggested?: boolean;
  sort?: "newest" | "match";
  page?: number;
};

export function publicSummary(entry: IndexEntry): JobSummary {
  const { sourceId, dedupeKey, contentHash, hidden, ...summary } = entry;
  return summary;
}

export function isEarlyCareer(job: JobSummary): boolean {
  return job.level !== "senior" && job.level !== "mid" && (job.minYears === null || job.minYears <= 2);
}

const dateOf = (job: JobSummary) => job.postedAt ?? job.firstSeenAt;

function passes(job: JobSummary, filters: JobFilters, words: string[], since: string | null): boolean {
  if (!!job.country !== (filters.place === "gulf")) return false;
  if (filters.techOnly && !job.isTech) return false;
  if (filters.earlyCareer && !isEarlyCareer(job)) return false;
  if (filters.city && !job.cities.includes(filters.city)) return false;
  if (filters.maxYears !== undefined && job.minYears !== null && job.minYears > filters.maxYears) return false;
  if (filters.statesPay && !job.salary) return false;
  if (filters.workMode && job.workMode !== filters.workMode) return false;
  if (since && dateOf(job) < since) return false;
  if (words.length) {
    const haystack = `${job.title} ${job.company} ${job.location} ${job.skills.join(" ")}`.toLowerCase();
    // "frontend developer" also finds "Front End Engineer".
    const loose = normalizeRole(haystack);
    if (!words.every(word => haystack.includes(word) || loose.includes(normalizeRole(word)))) return false;
  }
  return true;
}

type Ranked = { job: JobSummary; match: JobMatch };

const NEVER_SUGGESTED = ["Level", "Company", "Work permit"];

function worthSuggesting({ job, match }: Ranked, profile: CareerProfile): boolean {
  return (
    related(job, profile, match.matched) &&
    !namesAnotherTech(job.title, profile.skills) &&
    // One year short is worth a look; more is not.
    (job.minYears === null || profile.yearsExperience === null || job.minYears <= profile.yearsExperience + 1) &&
    !blockers(match).some(check => NEVER_SUGGESTED.includes(check.label))
  );
}

/** Best fit: nothing ruling it out, then the person's own roles, then skills. */
export function byFit(profile: CareerProfile) {
  const role = ({ job }: Ranked) =>
    matchingRole(job.title, profile.targetRoles) ? 0 : namesAnotherTech(job.title, profile.skills) ? 2 : 1;
  return (a: Ranked, b: Ranked) =>
    blockers(a.match).length - blockers(b.match).length || role(a) - role(b) || compareMatches(a.match, b.match);
}

export async function searchJobs(filters: JobFilters, profile: CareerProfile | null, now = new Date()) {
  const index = await readIndex();
  const words = (filters.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const since = filters.postedWithinDays
    ? new Date(now.getTime() - filters.postedWithinDays * 86_400_000).toISOString()
    : null;
  const matching = canMatch(profile) ? profile : null;

  // Cities alone say nothing about the work, so then there is nothing to pick by.
  const picky = filters.suggested && matching && (matching.skills.length > 0 || matching.targetRoles.length > 0) ? matching : null;

  const rows: Array<{ job: JobSummary; match: JobMatch | null }> = index.entries
    .filter(entry => !entry.hidden && passes(entry, filters, words, since))
    .map(entry => {
      const job = publicSummary(entry);
      return { job, match: matching ? matchJob(job, matching) : null };
    })
    .filter(row => !picky || worthSuggesting(row as Ranked, picky));

  const fit = matching && byFit(matching);
  rows.sort((a, b) => {
    if (filters.sort === "match" && fit && a.match && b.match) {
      const best = fit(a as Ranked, b as Ranked);
      if (best) return best;
    }
    return dateOf(b.job).localeCompare(dateOf(a.job));
  });

  const page = Math.max(1, filters.page ?? 1);
  return {
    items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: rows.length,
    page,
    pageSize: PAGE_SIZE,
    updatedAt: index.builtAt,
  };
}

export async function getJob(id: string): Promise<JobDetail | null> {
  const doc = await getStore().get<JobDetail & { sourceId?: string; closedAt?: string }>("jobs", id);
  if (!doc || (await getBlockedJobs()).has(id)) return null;
  const { sourceId, closedAt, ...job } = doc;
  return job;
}
