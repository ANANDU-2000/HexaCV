/**
 * Which listed jobs to suggest, and why. Rules only: every reason comes from the
 * listing or the profile, and there is no score to mistake for hiring chances.
 */
import type { CareerProfile, Education, EligibilityCheck, EmploymentType, JobMatch, JobSummary } from "./jobs";
import { EDUCATION_LABEL, EDUCATION_LEVELS } from "./jobs";
import { compareMatches, matchJob } from "./matching";

export type Recommendation = {
  job: JobSummary;
  match: JobMatch;
  reasons: string[];
};

export function employmentKind(value: string | null): EmploymentType | null {
  const text = (value ?? "").toLowerCase();
  if (text.includes("intern")) return "internship";
  if (text.includes("contract") || text.includes("temporary")) return "contract";
  if (text.includes("part")) return "part-time";
  if (text.includes("full") || text.includes("permanent")) return "full-time";
  return null;
}

function jobTypeCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck | null {
  const kind = job.level === "intern" ? "internship" : employmentKind(job.employmentType);
  if (!profile.employmentTypes.length || !kind) return null;
  return {
    label: "Job type",
    status: profile.employmentTypes.includes(kind) ? "meets" : "differs",
    detail: `Listed as ${kind}`,
  };
}

/** The lowest qualification a description asks for, when it asks plainly. */
export function educationCheck(description: string, education: Education): EligibilityCheck | null {
  const asked: Education | null = /\b(bachelor'?s?|b\.?tech|b\.?e\.|undergraduate degree|degree in (computer|engineering))/i.test(description)
    ? "bachelors"
    : /\b(master'?s degree|m\.?tech)\b/i.test(description)
      ? "masters"
      : /\bdiploma in\b/i.test(description)
        ? "diploma"
        : null;
  if (!asked) return null;
  const label = "Education";
  const asks = `Mentions a ${EDUCATION_LABEL[asked].toLowerCase()}`;
  if (!education) return { label, status: "unknown", detail: `${asks}; add yours to your profile` };
  const meets = EDUCATION_LEVELS.indexOf(education) >= EDUCATION_LEVELS.indexOf(asked);
  return { label, status: meets ? "meets" : "differs", detail: `${asks}; you have: ${EDUCATION_LABEL[education].toLowerCase()}` };
}

const words = (text: string) => text.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean);

/** A target role matches when the title has all its words. */
export function matchingRole(title: string, roles: string[]): string | null {
  const have = new Set(words(title));
  return roles.find(role => words(role).length > 0 && words(role).every(w => have.has(w))) ?? null;
}

/** Suggests only jobs that share a skill or a target role with the person. */
export function rankJobs(jobs: JobSummary[], profile: CareerProfile, limit = 20): Recommendation[] {
  return jobs
    .map(job => {
      const match = matchJob(job, profile);
      const type = jobTypeCheck(job, profile);
      if (type) match.checks.push(type);
      return { job, match, role: matchingRole(job.title, profile.targetRoles) };
    })
    .filter(r => r.match.matched.length > 0 || r.role)
    // A clear experience gap is not a recommendation.
    .filter(r => r.job.minYears === null || profile.yearsExperience === null || r.job.minYears <= profile.yearsExperience + 1)
    .sort(
      (a, b) =>
        Number(Boolean(b.role)) - Number(Boolean(a.role)) ||
        compareMatches(a.match, b.match) ||
        b.job.firstSeenAt.localeCompare(a.job.firstSeenAt)
    )
    .slice(0, limit)
    .map(({ job, match, role }) => ({
      job,
      match,
      reasons: [
        ...(role ? [`The title matches your target role "${role}"`] : []),
        ...(match.matched.length
          ? [`You list ${match.matched.length} of its ${job.skills.length} named skills: ${match.matched.join(", ")}`]
          : []),
        ...match.checks.filter(c => c.status === "meets").map(c => c.detail),
      ],
    }));
}
