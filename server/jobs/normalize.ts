/** Turns what a source sends into our job shape, without filling in gaps. */
import { createHash } from "node:crypto";
import { CITIES, GULF_COUNTRIES, type EmailBasis, type GulfCountry, type JobLevel, type JobSourceType, type WorkMode } from "@shared/jobs";
import { extractSkills } from "@shared/skills";
import { workRestriction } from "@shared/workRules";
import { applicationContact } from "../recipients";
import { cautionFlagsFor } from "./caution";

export const MAX_DESCRIPTION = 20_000;

export type RawJob = {
  /** An address the source shows beside the listing, without saying what it is for. */
  contactEmail?: string | null;
  closesAt?: string | null;
  walkIn?: boolean;
  externalId: string;
  title: string;
  company: string;
  location: string;
  /** ISO country code, when the source gives one. */
  country?: string | null;
  remote?: boolean;
  workplaceType?: string | null;
  descriptionHtml?: string;
  descriptionText?: string;
  applyUrl: string;
  postedAt?: string | number | null;
  employmentType?: string | null;
  salary?: string | null;
  publisher?: string | null;
};

export type NormalizedJob = {
  id: string;
  dedupeKey: string;
  title: string;
  company: string;
  location: string;
  country?: GulfCountry;
  cities: string[];
  workMode: WorkMode;
  level: JobLevel;
  minYears: number | null;
  isTech: boolean;
  skills: string[];
  employmentType: string | null;
  salary: string | null;
  postedAt: string | null;
  source: JobSourceType;
  publisher: string | null;
  applyUrl: string;
  /** An address the listing gives for applications. */
  applyEmail: string | null;
  workRule: string | null;
  emailBasis: EmailBasis | null;
  emailNote: string | null;
  closesAt: string | null;
  walkIn: boolean;
  cautionFlags: string[];
  description: string;
};

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", hellip: "…",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

/** Plain text with line breaks. The result is only ever shown as text. */
export function htmlToText(html: string): string {
  // Some boards send HTML that is itself entity-escaped.
  const markup = /&lt;\/?[a-z]/i.test(html) ? decodeEntities(html) : html;
  return decodeEntities(
    markup
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<\/(p|div|h[1-6]|ul|ol|tr)>|<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const CITY_PATTERNS: Array<[string, RegExp]> = CITIES.map(city => {
  const aliases: Record<string, string> = {
    Bengaluru: "bengaluru|bangalore",
    Gurugram: "gurugram|gurgaon",
    Delhi: "delhi",
    Kochi: "kochi|cochin",
    Thiruvananthapuram: "thiruvananthapuram|trivandrum",
    Thrissur: "thrissur|trichur|koratty",
    Mumbai: "mumbai|navi mumbai",
  };
  return [city, new RegExp(`\\b(?:${aliases[city] ?? city.toLowerCase()})\\b`, "i")];
});

export function findCities(location: string): string[] {
  return CITY_PATTERNS.filter(([, pattern]) => pattern.test(location)).map(([city]) => city);
}

/** True only when the listing itself places the job in India. */
export function isInIndia(location: string, country?: string | null): boolean {
  if (country && /^(in|ind|india)$/i.test(country.trim())) return true;
  return /\bindia\b/i.test(location) || findCities(location).length > 0;
}

const GULF: Record<GulfCountry, { code: RegExp; words: RegExp }> = {
  UAE: { code: /^(ae|are|uae|united arab emirates)$/i, words: /\bu\.?a\.?e\b|united arab emirates|\b(dubai|abu dhabi|sharjah|ajman|ras al khaimah)\b/i },
  "Saudi Arabia": { code: /^(sa|sau|ksa|saudi arabia)$/i, words: /\b(saudi|ksa|riyadh|jeddah|dammam|al khobar|makkah|madinah)\b/i },
  Qatar: { code: /^(qa|qat|qatar)$/i, words: /\b(qatar|doha)\b/i },
  Kuwait: { code: /^(kw|kwt|kuwait)$/i, words: /\bkuwait\b/i },
  Bahrain: { code: /^(bh|bhr|bahrain)$/i, words: /\b(bahrain|manama)\b/i },
  Oman: { code: /^(om|omn|oman)$/i, words: /\b(oman|muscat)\b/i },
};

/** "India", the Gulf country, or null when the listing places the job somewhere else. */
export function placeOf(location: string, country?: string | null): "India" | GulfCountry | null {
  if (isInIndia(location, country)) return "India";
  const said = country?.trim();
  return GULF_COUNTRIES.find(name => (said ? GULF[name].code.test(said) : GULF[name].words.test(location))) ?? null;
}

function workModeOf(raw: RawJob): WorkMode {
  const said = `${raw.workplaceType ?? ""} ${raw.location} ${raw.title}`.toLowerCase();
  if (/\bhybrid\b/.test(said)) return "hybrid";
  if (raw.remote || /\bremote\b|work from home/.test(said)) return "remote";
  if (/on-?site|in[- ]office/.test(said)) return "onsite";
  return "unknown";
}

export function levelOf(title: string): JobLevel {
  if (/\b(intern|internship|trainee|apprentice)\b/i.test(title)) return "intern";
  if (/\b(senior|sr\.?|staff|principal|lead|manager|director|head|architect|vp|avp|president)\b/i.test(title)) return "senior";
  if (/\b(junior|jr\.?|fresher|graduate|entry[- ]level|associate)\b|\b(sde|swe|engineer|developer|analyst)[-\s]{0,3}(i|1)\b(?![-–/]?\s*i)/i.test(title)) return "entry";
  if (/\b(sde|swe|engineer|developer|analyst)[-\s]{0,3}(ii|iii|iv|[234])\b/i.test(title)) return "mid";
  return "unknown";
}

const YEARS = /\b(\d{1,2})(?:\.\d)?\s*(\+|plus)?\s*(?:(-\s*to|-|–|—|to)\s*\d{1,2}(?:\.\d)?\s*(\+)?\s*)?(?:years?|yrs?)\b/gi;
/** Years that describe the company, an age or a contract, not what the applicant needs. */
const NOT_ASKED_BEFORE = /(\b(last|past|founded|for over|for more than|for nearly|in our|period of|combined|collective)|(^|\n)\s*for)\s*$/i;
const NOT_ASKED_AFTER = /^\s*(ago\b|of age\b|old\b|in business\b|of ((building|innovation|history|growth|trust|combined|collective)\b|operations?\b(?![^.\n]{0,30}\bexperience\b)))/i;

/**
 * The years of experience the description asks for. Separate requirements add up
 * to the largest one; "5 years, or 2 with a degree" counts as the smaller. A wrong
 * low figure would put someone forward for a job they can't get, so when unsure
 * this errs high.
 */
export function minYearsOf(description: string): number | null {
  const required: number[] = [];
  const preferred: number[] = [];
  for (const line of description.split(/[\n;•]|\.(?=\s)/)) {
    const found: number[] = [];
    for (const match of Array.from(line.matchAll(YEARS))) {
      const before = line.slice(Math.max(0, match.index - 60), match.index);
      const after = line.slice(match.index + match[0].length, match.index + match[0].length + 60);
      if (NOT_ASKED_BEFORE.test(before) || NOT_ASKED_AFTER.test(after)) continue;
      // "6+ years" and "3-6 years" read as requirements; a bare "5 years" needs to mention experience.
      const phrased = match[2] || match[3] || match[4] || /(minimum|at least)\s*(of\s*)?$/i.test(before);
      if (!phrased && !/experience|\bexp\b/i.test(before + match[0] + after)) continue;
      const years = Number(match[1]);
      if (years <= 20) found.push(years);
    }
    if (!found.length) continue;
    const asked = /\bor\b/i.test(line) ? Math.min(...found) : Math.max(...found);
    (/\b(preferred|nice to have|good to have|a plus|bonus)\b/i.test(line) ? preferred : required).push(asked);
  }
  const asked = required.length ? required : preferred;
  if (asked.length) return Math.max(...asked);
  return /\bfreshers?\b|no prior experience/i.test(description) ? 0 : null;
}

const TECH_TITLE =
  /\b(engineer|engineering|developer|sde|swe|programmer|data (?:analyst|scientist|engineer)|analytics|machine learning|ml|ai|devops|sre|site reliability|qa|sdet|test automation|security|cloud|database|dba|full[- ]?stack|front[- ]?end|back[- ]?end|android|ios|ui\/ux|ux|ui designer|product designer|software|technical support|systems? administrator|network)\b/i;
const NOT_TECH_TITLE = /\b(sales|account executive|business development|field|civil|mechanical|recruit|talent)\b/i;

export function isTechTitle(title: string): boolean {
  return TECH_TITLE.test(title) && !NOT_TECH_TITLE.test(title);
}

/** Apply links must be ordinary public https pages. */
export function safeApplyUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const isAddress = /^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".");
    const isLocal = host === "localhost" || /\.(local|internal|localhost)$/.test(host);
    if (url.protocol !== "https:" || url.username || url.password || isAddress || isLocal) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function toIsoDate(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function hashOf(...parts: string[]): string {
  return createHash("sha256").update(parts.join("\u0000")).digest("hex").slice(0, 32);
}

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Null when the job is not in India or the Gulf, or cannot be applied to safely. */
export function normalizeJob(source: JobSourceType, sourceId: string, raw: RawJob): NormalizedJob | null {
  const title = raw.title?.trim();
  const company = raw.company?.trim();
  const applyUrl = safeApplyUrl(raw.applyUrl);
  if (!raw.externalId || !title || !company || !applyUrl) return null;
  const location = raw.location?.trim() ?? "";
  const place = placeOf(location, raw.country);
  if (!place) return null;
  const country = place === "India" ? undefined : place;

  const description = (raw.descriptionText?.trim() || htmlToText(raw.descriptionHtml ?? "")).slice(0, MAX_DESCRIPTION);
  const cities = findCities(location);
  const walkIn = !!raw.walkIn || /\bwalk[- ]?in\b/i.test(title) || /\bwalk[- ]?in (drive|interviews?)\b/i.test(description);
  const contact = walkIn ? null : applicationContact(description, raw.contactEmail);
  const applyEmail = contact?.email ?? null;
  return {
    id: hashOf(sourceId, raw.externalId),
    dedupeKey: hashOf(squash(company), squash(title), country ?? cities.join(",")),
    title,
    company,
    location: location || place,
    ...(country && { country }),
    cities,
    workMode: workModeOf(raw),
    level: levelOf(title),
    // "Required Experience 6+ years" is often only in the title.
    minYears: minYearsOf(`${title}\n${description}`),
    isTech: isTechTitle(title),
    skills: extractSkills(`${title}\n${description}`),
    employmentType: raw.employmentType?.trim() || null,
    salary: raw.salary?.trim() || null,
    postedAt: toIsoDate(raw.postedAt),
    source,
    publisher: raw.publisher?.trim() || null,
    applyUrl,
    applyEmail,
    emailBasis: contact?.basis ?? null,
    emailNote: contact?.note ?? null,
    closesAt: raw.closesAt ?? null,
    walkIn,
    cautionFlags: cautionFlagsFor(title, description, applyEmail),
    workRule: workRestriction(description),
    description,
  };
}
