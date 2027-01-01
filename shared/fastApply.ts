/** Fast Apply: the browser extension opens and fills each company form, and the person presses Submit. */
import type { CloudAnswer } from "./cloudApply";
import type { FormAnswer } from "./formAnswers";

/** Most jobs in one line. */
export const FAST_APPLY_MAX = 50;
/** The extension's page in the Chrome Web Store. Empty until it is published there. */
export const FAST_APPLY_URL: string = "";

export type FastJob = {
  id: string;
  title: string;
  company: string;
  /** The page with the form, or the listing when the form is a click further. */
  url: string;
  answers: FormAnswer[];
  /** Which of the CVs below goes with it. */
  cv: string;
};

export type FastKit = {
  jobs: FastJob[];
  profile: Record<string, string>;
  /** What the person answered on earlier forms. */
  saved: CloudAnswer[];
  /** Questions whose answers are not used on the next form. */
  notKept: string;
  cvs: Record<string, { name: string; base64: string }>;
};

/** Sites that block accounts for automated clicks. Nothing of ours runs there. */
const PORTALS = /(^|\.)(linkedin\.com|naukri\.com|indeed\.(com|co\.in)|foundit\.in|shine\.com|glassdoor\.(com|co\.in)|internshala\.com|jooble\.org|adzuna\.(in|com))$/i;
export const isPortal = (host: string): boolean => PORTALS.test(host);

/** A page the extension may open and fill for a job. */
export function fastUrl(applyUrl: string | null | undefined): string | null {
  try {
    const url = new URL(applyUrl ?? "");
    return url.protocol === "https:" && !url.username && !url.port && !isPortal(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Questions whose answer is only right for one company, or is too private to keep. */
export const NOT_KEPT =
  /password|otp|one[- ]time|captcha|aadhaar|aadhar|\bpan\b|passport|\bssn\b|card|bank|iban|\bwhy\b|cover letter|motivat|gender|\bsex\b|race|ethnic|disab|veteran|pronoun|orientation|transgender|lgbt|religio|caste|marital|pregnan|date of birth|\bdob\b|health|criminal|convict|agree|consent|acknowledge|privacy|certify|declare/i;

/** Whether an answer typed on one form may be used on the next. */
export function worthKeeping({ label, value }: CloudAnswer, company: string): boolean {
  const name = company.toLowerCase().split(/[^a-z0-9]+/).find(w => w.length > 2);
  const text = label.toLowerCase();
  return !!value.trim() && value.length <= 200 && text.length > 2 && !NOT_KEPT.test(text) && !(name && text.includes(name)) && !/\b(this (role|job|position|company)|here|for us|with us|our (company|team))\b/.test(text);
}
