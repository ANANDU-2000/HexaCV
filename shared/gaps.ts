/** Which skills a target asks for that the person doesn't list, and how much each matters. */
import type { JobDetail, JobSummary } from "./jobs";

export type Importance = "core" | "important" | "useful";
export const IMPORTANCE_LABEL: Record<Importance, string> = {
  core: "Core",
  important: "Important",
  useful: "Good to have",
};

export type Gap = {
  skill: string;
  have: boolean;
  importance: Importance;
  /** Why it has that importance, in words. */
  evidence: string;
};

const ORDER: Importance[] = ["core", "important", "useful"];
const sorted = (gaps: Gap[]) =>
  gaps.sort((a, b) => ORDER.indexOf(a.importance) - ORDER.indexOf(b.importance) || a.skill.localeCompare(b.skill));

const lower = (values: string[]) => new Set(values.map(v => v.toLowerCase()));

const mentions = (text: string, skill: string) =>
  text.toLowerCase().split(skill.toLowerCase()).length - 1;

/** One listing: a skill in the title or repeated in the text weighs more. */
export function jobGaps(job: JobDetail, mine: string[]): Gap[] {
  const have = lower(mine);
  return sorted(
    job.skills.map(skill => {
      const times = mentions(job.description, skill);
      const inTitle = mentions(job.title, skill) > 0;
      return {
        skill,
        have: have.has(skill.toLowerCase()),
        importance: inTitle ? "core" : times > 1 ? "important" : "useful",
        evidence: inTitle ? "In the job title" : times > 1 ? `Mentioned ${times} times` : "Mentioned once",
      } satisfies Gap;
    })
  );
}

/** A role: how many of the listings for it name each skill. */
export function roleGaps(jobs: JobSummary[], mine: string[]): Gap[] {
  const have = lower(mine);
  const counts = new Map<string, number>();
  for (const job of jobs) for (const skill of job.skills) counts.set(skill, (counts.get(skill) ?? 0) + 1);
  return sorted(
    Array.from(counts, ([skill, n]) => {
      const share = n / jobs.length;
      return {
        skill,
        have: have.has(skill.toLowerCase()),
        importance: share >= 0.5 ? "core" : share >= 0.25 ? "important" : "useful",
        evidence: `In ${n} of ${jobs.length} listings`,
      } satisfies Gap;
      // Skills named by a single listing in many are noise.
    }).filter(g => jobs.length < 10 || (counts.get(g.skill) ?? 0) > 1)
  ).slice(0, 25);
}
