/**
 * What a CV already says about the job someone wants, so they aren't asked for
 * it again. Anything unclear is left blank, and nothing they set is replaced.
 */
import { mergeContent, resumeText } from "./applications";
import { workMonths, monthIndex, isInternship } from "./cvOrder";
import { CITIES, STATE_CITIES, type CareerProfile, type City } from "./jobs";
import { extractSkills } from "./skills";
import type { ResumeSection } from "./types";

const ALIASES: Record<string, City> = {
  bangalore: "Bengaluru",
  bombay: "Mumbai",
  gurgaon: "Gurugram",
  madras: "Chennai",
  cochin: "Kochi",
  trivandrum: "Thiruvananthapuram",
  trichur: "Thrissur",
};

/** A city as people write or say it, if it is one of ours. */
export const cityOf = (name: string): City | undefined => {
  const said = name.trim().toLowerCase();
  return CITIES.find(c => c.toLowerCase() === said) ?? ALIASES[said];
};

/** A city we know says the state and country too, so neither is asked. */
export function placeOf(name: string): { city: string; state: string; country: string } | undefined {
  const city = cityOf(name);
  const state = city && Object.entries(STATE_CITIES).find(([, cities]) => (cities as readonly string[]).includes(city))?.[0];
  return city && state ? { city, state, country: "India" } : undefined;
}

type Suggestion = Pick<CareerProfile, "headline" | "skills" | "yearsExperience" | "cities" | "targetRoles">;

export function suggestProfile(sections: ResumeSection[], now = new Date()): Suggestion {
  const content = mergeContent(sections);
  const headline = (content.header?.jobTitle || content.header?.targetRole || "").trim().slice(0, 120);
  const location = (content.header?.location ?? "").toLowerCase();
  const city =
    CITIES.find(c => location.includes(c.toLowerCase())) ??
    Object.entries(ALIASES).find(([alias]) => location.includes(alias))?.[1];

  const experiences = content.experiences ?? [];
  const undated = experiences.some(e => !isInternship(e.role) && monthIndex(e.startDate) === null);
  // No jobs at all means a fresher only when the CV shows they studied; an empty CV says nothing.
  // What the CV says outright beats adding up every job, some of them in another line of work.
  const stated = content.summary?.match(/\b(\d{1,2})\+?\s*years?\s+(?:of\s+)?(?:[a-z-]+\s+){0,4}experience\b/i);
  const yearsExperience = stated
    ? Number(stated[1])
    : experiences.length
    ? undated
      ? null
      : Math.floor(workMonths(experiences, now) / 12)
    : content.educations?.length
      ? 0
      : null;

  return {
    headline,
    skills: extractSkills(resumeText(content)).slice(0, 40),
    yearsExperience,
    cities: city ? [city] : [],
    targetRoles: searchableRole(content.header?.targetRole, headline),
  };
}

/** The first of these that is a job one can search for, not a stage such as "student". */
function searchableRole(...roles: Array<string | undefined>): string[] {
  const found = roles
    .map(role => (role ?? "").trim())
    .find(role => role && role.length <= 60 && !/[|,/]|\b(student|fresher|graduate|intern|internship|trainee)\b/i.test(role));
  return found ? [found] : [];
}

/** The profile with its blanks filled from the CV, or null when there is nothing to add. */
export function fillBlanks(profile: CareerProfile, suggestion: Suggestion): CareerProfile | null {
  const next = {
    ...profile,
    headline: profile.headline || suggestion.headline,
    skills: profile.skills.length ? profile.skills : suggestion.skills,
    yearsExperience: profile.yearsExperience ?? suggestion.yearsExperience,
    cities: profile.cities.length || profile.states.length ? profile.cities : suggestion.cities,
    targetRoles: profile.targetRoles.length ? profile.targetRoles : suggestion.targetRoles,
  };
  return JSON.stringify(next) === JSON.stringify(profile) ? null : next;
}
