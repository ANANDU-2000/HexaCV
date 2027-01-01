/**
 * Which listed jobs to suggest, and why. Rules only: every reason comes from the
 * listing or the profile, and there is no score to mistake for hiring chances.
 */
import type { CareerProfile, Education, EligibilityCheck, EmploymentType, JobMatch, JobSummary } from "./jobs";
import { EDUCATION_LABEL, EDUCATION_LEVELS } from "./jobs";
import { blockers, compareMatches, matchJob } from "./matching";
import { normalizeRole, roleFamily, sameWork } from "./roles";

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
    required: true,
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

const words = (text: string) => normalizeRole(text).split(/[^a-z0-9+#.]+/).filter(Boolean);

/** Words in a wanted role that a title for the same work often leaves out. */
const QUALIFIERS = /\b(applied|junior|jr|associate|trainee|fresher|graduate|entry[- ]level)\b/g;

/**
 * Words that would read as engineering work or an AI job and are neither:
 * "business development" is sales, "AI-assisted" is how someone works.
 */
const ASIDES = /\b(business develop\w*|ai[- ](assisted|driven|powered|enabled|first))\b/gi;

/** The words a title must have: without qualifiers, unless that would leave only one. */
function needed(role: string): string[] {
  const core = words(role.toLowerCase().replace(QUALIFIERS, " "));
  return core.length > 1 ? core : words(role);
}

/** A target role matches when the title has all the words that name the work. */
export function matchingRole(title: string, roles: string[]): string | null {
  const plain = new Set(words(title.replace(ASIDES, " ")));
  const whole = new Set(words(title));
  return (
    roles.find(role => {
      // Someone who asks for business development means those words.
      const have = role.search(ASIDES) >= 0 ? whole : plain;
      return needed(role).length > 0 && needed(role).every(w => have.has(w));
    }) ?? null
  );
}

/** A title built round one technology is only close for someone who lists it. */
const NAMED_TECH = /\b(java|python|php|ruby|golang|coldfusion|android|ios|flutter|angular|react|vue|node|laravel|django|salesforce|odoo|wordpress|shopify)\b|\.net\b|\bdot ?net\b/g;

export function namesAnotherTech(title: string, skills: string[]): boolean {
  const named = (title.toLowerCase().match(NAMED_TECH) ?? []).map(word => word.replace(/^dot ?net$/, ".net"));
  // Whole words, so knowing JavaScript is not knowing Java.
  const lists = (word: string) =>
    skills.some(skill => new RegExp(`(^|[^a-z])${word.replace(".", "\\.")}($|[^a-z])`).test(skill.toLowerCase()));
  return named.length > 0 && !named.some(lists);
}

const startingOut = /\b(trainee|fresher|intern|internship|junior|jr|apprentice|graduate)\b/i;

/**
 * For someone starting out, whose titles rarely match word for word: an
 * entry-level job in the same line of work that names their skills. Returns the
 * target role it is close to.
 */
export function nearRole(job: JobSummary, profile: CareerProfile, matched: string[]): string | null {
  if (profile.yearsExperience === null || profile.yearsExperience > 2) return null;
  if (job.level === "senior" || job.level === "mid") return null;
  const entry = job.level === "entry" || job.level === "intern" || (job.minYears !== null && job.minYears <= 1) || startingOut.test(job.title);
  if (!entry) return null;
  // Two of their skills, or one when a trainee listing hardly names any.
  if (matched.length < 2 && !(matched.length === 1 && job.skills.length <= 2 && startingOut.test(job.title))) return null;
  if (namesAnotherTech(job.title, profile.skills)) return null;
  const family = roleFamily(job.title);
  return family ? (profile.targetRoles.find(role => roleFamily(role) === family) ?? null) : null;
}

/**
 * The target role a title is another name for, such as "Accounts Executive" for
 * an accountant. Software titles cover much more, so those must name their skills.
 */
export function otherName(job: JobSummary, profile: CareerProfile, matched: string[]): string | null {
  if (namesAnotherTech(job.title, profile.skills)) return null;
  // Someone with experience asks for an internship by name.
  if (job.level === "intern" && (profile.yearsExperience ?? 0) >= 1 && !profile.employmentTypes.includes("internship")) return null;
  const role = profile.targetRoles.find(target => sameWork(job.title, target)) ?? null;
  if (!role || roleFamily(job.title) !== "software") return role;
  return matched.length >= 2 || (matched.length === 1 && job.skills.length <= 2) ? role : null;
}

/** In the person's line of work, whether or not something else rules it out. */
export function related(job: JobSummary, profile: CareerProfile, matched: string[]): boolean {
  if (matchingRole(job.title, profile.targetRoles)) return true;
  const family = roleFamily(job.title);
  return (family !== null && profile.targetRoles.some(role => roleFamily(role) === family)) || matched.length >= 2;
}

/** Every check for one job, including the ones that depend on its type. */
export function checkJob(job: JobSummary, profile: CareerProfile): JobMatch {
  const match = matchJob(job, profile);
  const type = jobTypeCheck(job, profile);
  if (type) match.checks.push(type);
  return match;
}

/** Suggests only jobs that share a skill or a target role with the person. */
export function rankJobs(jobs: JobSummary[], profile: CareerProfile, limit = 20): Recommendation[] {
  return jobs
    .map(job => ({ job, match: checkJob(job, profile), role: matchingRole(job.title, profile.targetRoles) }))
    .filter(r => r.match.matched.length > 0 || r.role)
    // A senior title or an excluded company is never a suggestion, however well the skills overlap.
    .filter(r => !blockers(r.match).some(c => c.label === "Level" || c.label === "Company" || c.label === "Work permit"))
    // A clear experience gap is not a recommendation.
    .filter(r => r.job.minYears === null || profile.yearsExperience === null || r.job.minYears <= profile.yearsExperience + 1)
    .sort(
      (a, b) =>
        Number(blockers(a.match).length > 0) - Number(blockers(b.match).length > 0) ||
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
