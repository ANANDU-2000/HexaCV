/**
 * Checks on what was read from a CV, without AI. A reader fills gaps with
 * guesses: a job marked current, a tool put on a project, an old job used as
 * the headline. Anything the CV doesn't say is left blank.
 */
import { isInternship } from "@shared/cvOrder";

type Job = { role?: string; startDate?: string; endDate?: string; current?: boolean };
type Project = { name?: string; description?: string; technologies?: string[] };

const plain = (text = "") => text.toLowerCase().replace(/[^a-z0-9+#]/g, "");
const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

const SAYS_CURRENT = /\b(present|current(ly)?|ongoing|to date|till (date|now)|since)\b|(-|–|—|\bto\b)\s*now\b/i;
const NOW = /^(present|current|now)$/i;

/** A job is current only when the CV says so, and "Present" is never a start date. */
export function datedAsWritten<T extends Job>(jobs: T[], source: string): T[] {
  const says = SAYS_CURRENT.test(source);
  return jobs.map(job => ({
    ...job,
    startDate: NOW.test(job.startDate?.trim() ?? "") ? "" : job.startDate,
    endDate: !says && NOW.test(job.endDate?.trim() ?? "") ? "" : job.endDate,
    current: says && !!job.current,
  }));
}

const SECTION = /^\W*(work\s+|professional\s+)?(experience|employment|education|skills|projects|internships?|summary|profile|objective|about|certifications?)\b.{0,12}$/i;

/** The lines above the first heading, where a person writes their own headline. */
function opening(source: string): string[] {
  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const heading = lines.findIndex((line, i) => i > 0 && SECTION.test(line));
  return lines.slice(0, heading < 0 ? 8 : Math.min(heading, 8));
}

/** A past job or an internship isn't a headline unless the person wrote it as one. */
export function ownHeadline(title: string, source: string, jobs: Job[]): string {
  const wanted = plain(title);
  if (!wanted || /^(student|fresher|graduate|intern|trainee)$/.test(wanted)) return "";
  // A title written nowhere in the CV was made up by the reader.
  if (!plain(source).includes(wanted)) return "";
  if (opening(source).some(line => plain(line).includes(wanted))) return title;
  const held = jobs.filter(job => plain(job.role) === wanted);
  if (!held.length) return title;
  return held.some(job => job.current && !isInternship(job.role)) ? title : "";
}

/** The role someone is after, only when the CV names it. */
export const statedRole = (role: string, source: string) => (plain(source).includes(plain(role)) ? role : "");

/** A project keeps a description only when the CV's own words make it up. */
export function describedAsWritten<T extends { description?: string }>(projects: T[], source: string): T[] {
  const written = source.toLowerCase();
  return projects.map(project => {
    const words = (project.description ?? "").toLowerCase().match(/[a-z]{4,}/g) ?? [];
    // Stems, so "tracks" still counts where the CV wrote "tracking".
    const added = words.filter(word => !written.includes(word.slice(0, 5)));
    return added.length * 3 > words.length ? { ...project, description: "" } : project;
  });
}

/** Where a name is written as whole words. */
function placesOf(name: string, lower: string): number[] {
  const escaped = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Array.from(lower.matchAll(new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "g")), m => m.index);
}

/** Whether only a bullet or a number comes before it on its line. */
const opensLine = (lower: string, at: number) =>
  /^[^a-z0-9]*(\d{1,2}[.)]\s*)?$/.test(lower.slice(lower.lastIndexOf("\n", at) + 1, at));

/** A project lists only tools written with it, not any tool found elsewhere in the CV. */
export function toolsAsWritten<T extends Project>(projects: T[], source: string): T[] {
  const lower = source.toLowerCase();
  const places = projects.map(p => (p.name ? placesOf(p.name, lower) : []));
  // Where a name opens a line it is that project's own entry, not a mention in the summary.
  const entries = places.map(found => found.filter(at => opensLine(lower, at)));
  return projects.map((project, i) => {
    // A name the reader reworded can't be located, so its tools are left as read.
    if (!places[i].length) return project;
    // Another project's name inside a sentence doesn't end this one; only its entry does.
    const others = places.flatMap((found, j) => (j === i ? [] : entries[j].length ? entries[j] : found.slice(0, 1)));
    const own = (entries[i].length ? entries[i] : places[i])
      .map(at => {
        const end = Math.min(at + 600, ...others.filter(other => other > at));
        return plain(source.slice(lower.lastIndexOf("\n", at) + 1, end));
      })
      .join(" ");
    return { ...project, technologies: (project.technologies ?? []).filter(tool => own.includes(plain(tool))) };
  });
}

const ECHO_VERBS = /^(built|made|created|developed|designed|did|done|a|an|the)$/;

/** A one-line project is its title; a description that only says the title again is left out. */
export function withoutEcho<T extends Project>(projects: T[]): T[] {
  return projects.map(project => {
    const title = new Set(words(project.name ?? ""));
    const said = words(project.description ?? "").filter(word => !ECHO_VERBS.test(word));
    return title.size >= 4 && said.every(word => title.has(word)) ? { ...project, description: "" } : project;
  });
}

const ROLE_NOUNS = /^(assistant|executive|associate|engineer|developer|manager|intern|specialist|officer|operator|staff|worker)$/i;
const PLACE_WORDS = /^(shop|store|company|startup|firm|agency|office)$/i;

/** A reader completes "worked in a shop billing" into a job title and an employer. Neither was written. */
export function titlesAsWritten<T extends Job & { company?: string }>(jobs: T[], source: string): T[] {
  const written = new Set(words(source));
  return jobs.map(job => {
    const parts = (job.role ?? "").split(/\s+/).filter(Boolean);
    const kept = parts.filter(part => !ROLE_NOUNS.test(part) || written.has(part.toLowerCase()));
    const company = job.company?.trim() ?? "";
    // "Shop" is an employer's name only if the CV ever writes it as one.
    const generic = PLACE_WORDS.test(company) && !source.includes(company[0].toUpperCase() + company.slice(1).toLowerCase());
    return {
      ...job,
      role: kept.length ? kept.join(" ") : job.role,
      company: generic && kept.length ? "" : job.company,
    };
  });
}

const lineWith = (source: string, name: string) => {
  const wanted = plain(name);
  return wanted.length < 4 ? undefined : source.split(/\r?\n/).find(line => plain(line).includes(wanted));
};

/** "Part-time" beside an employer is a fact about the job, so it stays with it. */
export function employmentAsWritten<T extends Job & { company?: string }>(jobs: T[], source: string): T[] {
  return jobs.map(job => {
    const terms = lineWith(source, job.company ?? "")?.match(/\b(part[- ]time|freelance|contract|volunteer)\b/i)?.[0];
    if (!terms || plain(`${job.role} ${job.company}`).includes(plain(terms))) return job;
    return { ...job, company: `${job.company} (${terms})` };
  });
}

const MONTH = "(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.? )?(?:19|20)\\d{2}";
const RANGE = new RegExp(`\\b${MONTH}\\s*(?:-|–|—|to)\\s*(?:${MONTH}|present)`, "i");
const rangeFor = (source: string, name: string) => lineWith(source, name)?.match(RANGE)?.[0];

/** A course keeps the dates written beside it, which the reader has no field for. */
export function datedItems<T extends { items: Array<{ title: string; subtitle?: string; description?: string }> }>(sections: T[], source: string): T[] {
  return sections.map(section => ({
    ...section,
    items: section.items.map(item => {
      const range = rangeFor(source, item.title);
      if (!range || plain(`${item.title} ${item.subtitle} ${item.description}`).includes(plain(range))) return item;
      return { ...item, subtitle: [item.subtitle, range].filter(Boolean).join(", ") };
    }),
  }));
}

/** An issuer, a grade's name and a course's start date as the CV has them. */
export function studiesAsWritten<
  E extends { degree?: string; institution?: string; graduationDate?: string; gpa?: string },
  C extends { issuer?: string },
>(educations: E[], certifications: C[], source: string) {
  const cgpa = /\bCGPA\b/.test(source);
  return {
    educations: educations.map(e => {
      const range = rangeFor(source, e.degree || e.institution || "");
      const end = e.graduationDate?.trim();
      return {
        ...e,
        graduationDate: range && end && range.endsWith(end) ? range : e.graduationDate,
        gpa: cgpa && e.gpa && /^[\d./ %]+$/.test(e.gpa) ? `CGPA ${e.gpa}` : e.gpa,
      };
    }),
    certifications: certifications.map(c => (c.issuer && !plain(source).includes(plain(c.issuer)) ? { ...c, issuer: "" } : c)),
  };
}

const SMALL = new Set(["a", "an", "the", "for", "at", "in", "of", "on", "with", "and", "to"]);
/** "Won" and "winning" say the same; a project that says neither doesn't tell the result. */
const sameWin = (word: string) => (/^(won|wins|winner|winning)$/.test(word) ? "win" : word);

/** A prize already told under a project isn't listed a second time. */
export function notInProjects(achievements: string[], projects: Project[]): string[] {
  const told = projects.map(p => new Set(words(`${p.name} ${p.description}`).map(sameWin)));
  return achievements.filter(achievement => {
    const wanted = words(achievement).map(sameWin).filter(word => !SMALL.has(word));
    return wanted.length < 3 || !told.some(have => wanted.every(word => have.has(word)));
  });
}
