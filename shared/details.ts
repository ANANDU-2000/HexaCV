/**
 * One set of a person's details for every form and email. What they saved comes
 * first; the CV and career profile fill the rest. Nothing here is a guess.
 */
import { mergeContent } from "./applications";
import { DETAIL_FIELDS, FRESHER_DETAILS, type DetailField } from "./cloudApply";
import { CITIES, STATE_CITIES } from "./jobs";
import type { ResumeSection } from "./types";

export type Details = Record<string, string>;

const web = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

function fromCv(sections: ResumeSection[]): Details {
  const { header, experiences = [], educations = [] } = mergeContent(sections);
  // The sample CV is nobody's.
  if (!header || /\bdemo candidate\b/i.test(header.name ?? "")) return {};
  const links = (header.links ?? []).map(l => l.url?.trim() ?? "").filter(Boolean);
  const phone = header.phone?.trim() ?? "";
  const place = header.location?.trim() ?? "";
  const city = header.locationFields?.city?.trim() || place.split(",")[0].trim();
  const now = experiences.find(e => e.current);
  const inIndia = header.countryCode === "IN" || /^\+91/.test(phone) || /\bindia\b/i.test(place) || CITIES.some(c => c.toLowerCase() === city.toLowerCase());
  const state = Object.entries(STATE_CITIES).find(([, cities]) => (cities as readonly string[]).some(c => c.toLowerCase() === city.toLowerCase()))?.[0] ?? "";
  // The latest studies, by the year written beside them.
  const yearOf = (date?: string) => Number((date ?? "").match(/\b(19|20)\d{2}\b(?!.*\b(19|20)\d{2}\b)/)?.[0] ?? 0);
  const studied = [...educations].sort((a, b) => yearOf(b.graduationDate) - yearOf(a.graduationDate))[0];
  const site = (pattern: RegExp) => links.find(l => pattern.test(l));
  const other = links.find(l => !/linkedin\.|github\./i.test(l));
  return {
    phone,
    city,
    country: inIndia ? "India" : "",
    state: inIndia ? state : "",
    degree: studied?.degree?.trim() ?? "",
    college: studied?.institution?.trim() ?? "",
    gradYear: studied && yearOf(studied.graduationDate) ? String(yearOf(studied.graduationDate)) : "",
    currentCompany: now?.company?.trim() ?? "",
    currentTitle: now?.role?.trim() ?? "",
    linkedin: web(site(/linkedin\./i) ?? ""),
    github: web(site(/github\./i) ?? ""),
    website: web(other ?? ""),
  };
}

export function detailsFrom(sections: ResumeSection[], saved: Details, years: number | null): Details {
  const read = fromCv(sections);
  const working = mergeContent(sections).experiences?.some(e => e.current);
  const next: Details = {};
  for (const { id } of DETAIL_FIELDS) {
    const value = [saved[id], read[id] === "https://" ? "" : read[id], years === 0 && !working ? FRESHER_DETAILS[id] : ""].find(v => v?.trim());
    if (value) next[id] = value.trim();
  }
  // The career profile holds the whole years; "1.5" typed on a form still agrees with its 1.
  if (years !== null && Math.floor(parseFloat(next.experience)) !== years) next.experience = String(years);
  return next;
}

export const missingDetails = (details: Details): DetailField[] => DETAIL_FIELDS.filter(f => f.required && !details[f.id]?.trim());

/** What a post asks the applicant to state, answered from what they saved. */
export function detailLine(post: string, details: Details): string {
  const asks = (pattern: RegExp) => pattern.test(post);
  const pay = "(ctc|salary|remuneration|compensation)";
  return [
    details.noticePeriod && asks(/\bnotice period\b/i) && (/^immediate/i.test(details.noticePeriod) ? "I can join immediately." : `My notice period is ${details.noticePeriod}.`),
    details.currentCtc && details.currentCtc !== "0" && asks(new RegExp(`\\bcurrent ${pay}\\b|\\bcurrent (and|&|/) expected ${pay}\\b`, "i")) && `My current pay is ${details.currentCtc} a year.`,
    details.expectedCtc && asks(new RegExp(`\\bexpected ${pay}\\b`, "i")) && `I expect ${details.expectedCtc} a year.`,
  ].filter(Boolean).join(" ");
}
