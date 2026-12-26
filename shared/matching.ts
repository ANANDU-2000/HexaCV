/**
 * Deterministic job matching. Eligibility (can I apply?) is kept apart from
 * skills (how much of the listing do I have?), and there is no percentage score.
 */
import type { CareerProfile, EligibilityCheck, JobMatch, JobSummary } from "./jobs";
import { canonicalSkill } from "./skills";

const MODE_LABEL = { remote: "remote", hybrid: "hybrid", onsite: "on-site", unknown: "not stated" };

function locationCheck(job: JobSummary, profile: CareerProfile): EligibilityCheck {
  const label = "Location";
  if (job.workMode === "remote" && profile.workModes.includes("remote")) {
    return { label, status: "meets", detail: "Remote, which you're open to" };
  }
  if (!profile.cities.length) {
    return { label, status: "unknown", detail: "Add preferred cities to your profile" };
  }
  if (!job.cities.length) {
    return { label, status: "unknown", detail: "The listing doesn't name a city" };
  }
  const shared = job.cities.filter(city => profile.cities.includes(city));
  return shared.length
    ? { label, status: "meets", detail: `In ${shared.join(", ")}` }
    : { label, status: "differs", detail: `In ${job.cities.join(", ")}, not one of your cities` };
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
  };
}

export function matchJob(job: JobSummary, profile: CareerProfile): JobMatch {
  const mine = new Set(profile.skills.map(s => canonicalSkill(s).toLowerCase()));
  return {
    checks: [locationCheck(job, profile), workModeCheck(job, profile), experienceCheck(job, profile)],
    matched: job.skills.filter(s => mine.has(s.toLowerCase())),
    missing: job.skills.filter(s => !mine.has(s.toLowerCase())),
  };
}

/** Best first: fewest mismatches, then most skills, then fewest gaps. */
export function compareMatches(a: JobMatch, b: JobMatch): number {
  const differs = (m: JobMatch) => m.checks.filter(c => c.status === "differs").length;
  return (
    differs(a) - differs(b) ||
    b.matched.length - a.matched.length ||
    a.missing.length - b.missing.length
  );
}

/** A profile with nothing to compare gives no useful match. */
export function canMatch(profile: CareerProfile | null): profile is CareerProfile {
  return !!profile && (profile.skills.length > 0 || profile.cities.length > 0 || profile.yearsExperience !== null);
}
