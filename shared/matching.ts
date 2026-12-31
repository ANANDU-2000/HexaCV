/**
 * Deterministic job matching. Eligibility (can I apply?) is kept apart from
 * skills (how much of the listing do I have?), and there is no percentage score.
 */
import { STATE_CITIES, type CareerProfile, type EligibilityCheck, type JobMatch, type JobSummary } from "./jobs";
import { canonicalSkill } from "./skills";

const MODE_LABEL = { remote: "remote", hybrid: "hybrid", onsite: "on-site", unknown: "not stated" };

function locationCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck {
  const label = "Location";
  // No work mode chosen means any, as it does everywhere else.
  if (job.workMode === "remote" && (!profile.workModes.length || profile.workModes.includes("remote"))) {
    return { label, status: "meets", detail: "Remote, which you're open to" };
  }
  const preferred: string[] = [...profile.cities, ...profile.states.flatMap(state => STATE_CITIES[state] ?? [])];
  if (!preferred.length) {
    return { label, status: "unknown", detail: "Add preferred cities to your profile" };
  }
  if (!job.cities.length) {
    return { label, status: "unknown", detail: "The listing doesn't name a city" };
  }
  const shared = job.cities.filter(city => preferred.includes(city));
  if (shared.length) return { label, status: "meets", detail: `In ${shared.join(", ")}` };
  return profile.relocate
    ? { label, status: "meets", detail: `In ${job.cities.join(", ")}; you're open to moving` }
    : { label, status: "differs", detail: `In ${job.cities.join(", ")}, not one of your cities`, required: true };
}

function workModeCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck {
  const label = "Work mode";
  if (job.workMode === "unknown") {
    return { label, status: "unknown", detail: "The listing doesn't say" };
  }
  if (!profile.workModes.length) {
    return { label, status: "unknown", detail: `Listed as ${MODE_LABEL[job.workMode]}` };
  }
  return {
    label,
    status: profile.workModes.includes(job.workMode) ? "meets" : "differs",
    detail: `Listed as ${MODE_LABEL[job.workMode]}`,
    required: true,
  };
}

function experienceCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck {
  const label = "Experience";
  if (job.minYears === null) {
    return { label, status: "unknown", detail: "No years stated in the listing" };
  }
  const asks = `Asks for ${job.minYears}+ ${job.minYears === 1 ? "year" : "years"}`;
  if (profile.yearsExperience === null) {
    return { label, status: "unknown", detail: `${asks}; add yours to your profile` };
  }
  return {
    label,
    status: profile.yearsExperience >= job.minYears ? "meets" : "differs",
    detail: `${asks}; you have ${profile.yearsExperience}`,
    required: true,
  };
}

/** Years a title's seniority takes for granted. */
const LEVEL_YEARS = { senior: 4, mid: 2 };

/** Keeps freshers away from senior titles even when the skills overlap. */
function levelCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck | null {
  if (profile.yearsExperience === null) return null;
  if (job.level === "senior" || job.level === "mid") {
    return profile.yearsExperience >= LEVEL_YEARS[job.level]
      ? null
      : { label: "Level", status: "differs", detail: `A ${job.level}-level title`, required: true };
  }
  if (job.level === "intern" && profile.yearsExperience >= 3 && !profile.employmentTypes.includes("internship")) {
    return { label: "Level", status: "differs", detail: "An internship", required: true };
  }
  return null;
}

function salaryCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck | null {
  const want = profile.minSalaryLpa;
  if (want === null) return null;
  const label = "Salary";
  if (!job.salary) return { label, status: "unknown", detail: "The listing doesn't state pay" };
  // Only compare what is plainly yearly rupees; anything else the person reads themselves.
  const amounts = (job.salary.match(/\d[\d,]*/g) ?? []).map(a => Number(a.replace(/,/g, "")));
  if (!/\bINR\b|₹/.test(job.salary) || !/year|annual/i.test(job.salary) || !amounts.length) {
    return { label, status: "unknown", detail: `Listed as ${job.salary}; compare it yourself` };
  }
  const top = Math.max(...amounts) / 100_000;
  return top >= want
    ? { label, status: "meets", detail: `Pays up to ${top} lakh a year` }
    : { label, status: "differs", detail: `Pays up to ${top} lakh a year, below your ${want}`, required: true };
}

const companyKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

function companyCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck | null {
  if (!profile.excludedCompanies.length) return null;
  const company = companyKey(job.company);
  return profile.excludedCompanies.some(name => companyKey(name) === company)
    ? { label: "Company", status: "differs", detail: `You excluded ${job.company}`, required: true }
    : null;
}

const workPermitCheck = (job: JobSummary): EligibilityCheck | null =>
  job.workRule
    ? { label: "Work permit", status: "differs", detail: `The listing says: "${job.workRule}"`, required: true }
    : null;

/** The differences that rule a job out. */
export function blockers(match: JobMatch): EligibilityCheck[] {
  return match.checks.filter(c => c.required && c.status === "differs");
}

export function matchJob(job: JobSummary, profile: CareerProfile): JobMatch {
  // "React (basic)" still counts as React.
  const mine = new Set(profile.skills.map(s => canonicalSkill(s.replace(/\s*\((basic|beginner|learning|familiar)\)$/i, "")).toLowerCase()));
  return {
    checks: [
      locationCheck(job, profile),
      workModeCheck(job, profile),
      experienceCheck(job, profile),
      levelCheck(job, profile),
      salaryCheck(job, profile),
      companyCheck(job, profile),
      workPermitCheck(job),
    ].filter((check): check is EligibilityCheck => check !== null),
    matched: job.skills.filter(s => mine.has(s.toLowerCase())),
    missing: job.skills.filter(s => !mine.has(s.toLowerCase())),
  };
}

/** Best first: nothing ruling it out, fewest mismatches, then most skills, then fewest gaps. */
export function compareMatches(a: JobMatch, b: JobMatch): number {
  const differs = (m: JobMatch) => m.checks.filter(c => c.status === "differs").length;
  return (
    blockers(a).length - blockers(b).length ||
    differs(a) - differs(b) ||
    b.matched.length - a.matched.length ||
    a.missing.length - b.missing.length
  );
}

/** A profile with nothing to compare gives no useful match. */
export function canMatch(profile: CareerProfile | null): profile is CareerProfile {
  return !!profile && (profile.skills.length > 0 || profile.cities.length > 0 || profile.yearsExperience !== null);
}
