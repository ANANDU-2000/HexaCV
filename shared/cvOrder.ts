/**
 * Which order a CV's sections go in. A person's own order wins; otherwise it is
 * chosen from what the CV shows: working history, a student or recent graduate,
 * or academic research.
 */
import type { Experience, ResumeSection, ResumeSectionType } from "./types";

export type CandidateStage = "experienced" | "fresher" | "academic";

/** A block on the page. Custom sections are split so research can lead an academic CV. */
export type CvBlock = Exclude<ResumeSectionType, "header" | "custom"> | "custom:interests" | "custom:publications" | "custom";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Months since year 0 for "Mar 2022", "03/2022", "2022-03" or "2022"; null when unreadable. */
export function monthIndex(text: string | undefined, fallbackMonth = 0): number | null {
  const value = (text ?? "").trim().toLowerCase();
  const year = /(?:19|20)\d{2}/.exec(value);
  if (!year) return null;
  const named = MONTHS.findIndex(m => new RegExp(`\\b${m}`).test(value));
  const numbered = /^(\d{1,2})[/.-](?:19|20)\d{2}$/.exec(value) ?? /^(?:19|20)\d{2}[/.-](\d{1,2})\b/.exec(value);
  const month = named >= 0 ? named : numbered && Number(numbered[1]) >= 1 && Number(numbered[1]) <= 12 ? Number(numbered[1]) - 1 : fallbackMonth;
  return Number(year[0]) * 12 + month;
}

export const isInternship = (role: string | undefined) => /\b(intern|internship|trainee|apprentice)\b/i.test(role ?? "");

/** Months of work that isn't an internship, with overlapping jobs counted once. */
export function workMonths(experiences: Experience[], now = new Date()): number {
  const today = now.getFullYear() * 12 + now.getMonth();
  const spans = experiences
    .filter(e => !isInternship(e.role))
    .map(e => {
      const start = monthIndex(e.startDate);
      const end = e.current || /present|current|now/i.test(e.endDate ?? "") ? today : monthIndex(e.endDate, 11);
      return start === null || end === null ? null : ([start, Math.min(end, today) + 1] as const);
    })
    .filter((s): s is readonly [number, number] => !!s && s[1] > s[0])
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let until = 0;
  for (const [start, end] of spans) {
    total += Math.max(0, end - Math.max(start, until));
    until = Math.max(until, end);
  }
  return total;
}

const RESEARCH_INTERESTS = /research\s+interests?/i;
const PUBLICATIONS = /publications?|papers|conference/i;

export const customKind = (title: string): "custom:interests" | "custom:publications" | "custom" =>
  RESEARCH_INTERESTS.test(title) ? "custom:interests" : PUBLICATIONS.test(title) ? "custom:publications" : "custom";

type Content = ResumeSection["content"];

export function candidateStage(content: Content, now = new Date()): CandidateStage {
  const experiences = content.experiences ?? [];
  const research =
    (content.customSections ?? []).some(c => c.items?.length && customKind(c.title) !== "custom") ||
    (content.educations ?? []).some(e => /\bph\.?\s?d\b|doctora/i.test(`${e.degree} ${e.field}`));
  // A year in a job outside research outweighs a paper or a doctorate.
  const industry =
    workMonths(experiences, now) >= 12 && !experiences.some(e => /research|professor|lecturer|post[- ]?doc|fellow|scholar/i.test(e.role));
  if (research && !industry) return "academic";
  // Jobs whose dates can't be read still count as work, so nobody is filed as a student by mistake.
  const undated = experiences.some(e => !isInternship(e.role) && monthIndex(e.startDate) === null);
  return undated || workMonths(experiences, now) >= 12 ? "experienced" : "fresher";
}

const TAIL: CvBlock[] = ["certifications", "achievements", "languages", "custom", "references"];

const ORDERS: Record<CandidateStage, CvBlock[]> = {
  experienced: ["summary", "skills", "experience", "projects", "education", "custom:interests", "custom:publications", ...TAIL],
  fresher: ["summary", "skills", "projects", "education", "experience", "custom:interests", "custom:publications", ...TAIL],
  academic: ["summary", "custom:interests", "education", "experience", "custom:publications", "projects", "skills", ...TAIL],
};

/** The order sections are created in. Anything else was arranged by the person. */
const STANDARD: ResumeSectionType[] = [
  "summary",
  "skills",
  "experience",
  "projects",
  "education",
  "certifications",
  "achievements",
  "languages",
  "references",
];

/** The person's order, or null when they haven't moved anything. */
function ownOrder(sections: ResumeSection[]): ResumeSectionType[] | null {
  const own = [...sections].sort((a, b) => a.order - b.order).map(s => s.type);
  const standard = own.filter(type => STANDARD.includes(type));
  const untouched = standard.every((type, i) => !i || STANDARD.indexOf(standard[i - 1]) <= STANDARD.indexOf(type));
  return untouched && !sections.some(s => s.placed) ? null : own.filter(type => type !== "header");
}

export function blockOrder(sections: ResumeSection[], content: Content, now = new Date()): CvBlock[] {
  const smart = ORDERS[candidateStage(content, now)];
  const own = ownOrder(sections);
  if (!own) return smart;
  const chosen = own.flatMap((type): CvBlock[] =>
    type === "header" ? [] : type === "custom" ? ["custom:interests", "custom:publications", "custom"] : [type]
  );
  return Array.from(new Set([...chosen, ...smart]));
}

/** "Internships" when that is all the experience shows. */
export const experienceTitle = (experiences: Experience[]) =>
  experiences.length && experiences.every(e => isInternship(e.role)) ? "Internships" : "Experience";
