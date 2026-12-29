/** A field-by-field summary of the listings held today. Counts only; nothing estimated. */
import type { JobSummary } from "./jobs";
import { roleFamily, type RoleFamily } from "./roles";

export const FIELD_LABEL: Record<RoleFamily | "all", string> = {
  all: "All roles",
  software: "Software",
  testing: "Testing",
  data: "Data",
  support: "Support",
  design: "Design",
  marketing: "Marketing",
  sales: "Sales",
  hr: "HR",
  accounts: "Accounts",
  content: "Content",
  teaching: "Teaching",
};

export type FieldKey = keyof typeof FIELD_LABEL;
export type Count = { name: string; count: number };
export type FieldSnapshot = {
  key: FieldKey;
  total: number;
  roles: Count[];
  skills: Count[];
  cities: Count[];
  /** Listings asking for one year or less, and listings that name no number. */
  freshers: number;
  yearsNotStated: number;
  newThisWeek: number;
  remote: number;
};

/** A field with fewer listings than this says too little to show. */
export const MIN_LISTINGS = 3;

const top = (names: string[], limit: number): Count[] => {
  const seen = new Map<string, Count>();
  for (const name of names) {
    const key = name.toLowerCase();
    const row = seen.get(key);
    if (row) row.count += 1;
    else seen.set(key, { name, count: 1 });
  }
  return Array.from(seen.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
};

/** "React Developer (Fresher) - Kochi" and "React Developer" are one role. */
const roleName = (title: string) => {
  const plain = title.replace(/\([^)]*\)|\[[^\]]*\]/g, "").split(/\s[-–|]\s/)[0];
  // What follows a comma is usually the team, but "Manager, Sales" needs it.
  const head = plain.split(/[,:]/)[0].trim();
  return (head.includes(" ") ? head : plain).replace(/\s+/g, " ").trim() || title;
};

function field(key: FieldKey, jobs: JobSummary[], weekAgo: string): FieldSnapshot {
  return {
    key,
    total: jobs.length,
    roles: top(jobs.map(job => roleName(job.title)), 4),
    skills: top(jobs.flatMap(job => job.skills), 6),
    cities: top(jobs.flatMap(job => job.cities), 5),
    freshers: jobs.filter(job => job.minYears !== null && job.minYears <= 1).length,
    yearsNotStated: jobs.filter(job => job.minYears === null).length,
    newThisWeek: jobs.filter(job => (job.postedAt ?? job.firstSeenAt) >= weekAgo).length,
    remote: jobs.filter(job => job.workMode === "remote").length,
  };
}

/** "All roles" first, then each field with enough listings, biggest first. */
export function hiringSnapshot(jobs: JobSummary[], now = new Date()): FieldSnapshot[] {
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const groups = new Map<RoleFamily, JobSummary[]>();
  for (const job of jobs) {
    const family = roleFamily(job.title);
    if (family) groups.set(family, [...(groups.get(family) ?? []), job]);
  }
  const fields = Array.from(groups)
    .filter(([, list]) => list.length >= MIN_LISTINGS)
    .map(([key, list]) => field(key, list, weekAgo))
    .sort((a, b) => b.total - a.total);
  return [field("all", jobs, weekAgo), ...fields];
}
