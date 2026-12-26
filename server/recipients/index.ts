/**
 * Which addresses in a listing or post are meant for applications. A CV only
 * goes where the text asks for applications. Nothing is ever guessed.
 */
import { plainAddresses } from "@shared/applyAsks";
import type { ApplicationRoute, FoundEmail } from "@shared/hiring";

const EMAIL = /[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

/** Mailboxes that are never for applications, whatever the text says. */
const REFUSED_LOCAL =
  /^(no-?reply|do-?not-?reply|accessib|accommodat|candidate_accessibility|fraud|scam|phishing|privacy|dpo|gdpr|legal|security|abuse|grievance|support|help(desk)?$|press$|media$|investor|sales$|billing|unsubscribe|enquir|inquir|query|queries|feedback|complaints?|partnerships?|marketing$|accounts?$|admissions?$|webmaster|newsletter)/i;

/** Sentences that mention an address for another purpose, or forbid it. */
const OTHER_PURPOSE: Array<[RegExp, string]> = [
  [/accommodat|accessib|disabilit|unable to (access|use)|alternative method|require assistance|need assistance/i, "It is for accessibility help, not applications."],
  [/fraud|scam|phishing|suspicious|impersonat/i, "It is for reporting fraud, not applications."],
  [/privacy|personal data|grievance|unsubscribe|data protection/i, "It is for privacy requests, not applications."],
  [/(do not|don't|please no|never)\b[^.]{0,40}\b(send|e-?mail|mail)|not accept(ing)?\b[^.]{0,30}(e-?mail)/i, "The post says not to email."],
];

// A company's own profile and "application development" are not the person's papers.
const DOCUMENT =
  "(resume|r[ée]sum[ée]|cv|curriculum vitae|" +
  "(?<!\\b(?:web|mobile|software|cloud|enterprise|desktop|android|ios|saas)\\s)application(?=s?\\b(?!\\s+(?:develop|server|support|programm|security|design|engineer|test|architect|performance|software|manag)))|" +
  "(?<!\\b(?:our|company|company's|job|role|linkedin|github|social|business)\\s)(?:profile|portfolio))s?";

/** A line about questions is not a place for CVs, unless it asks for a CV in so many words. */
const ENQUIRY = /\b(questions?|quer(y|ies)|enquir\w*|inquir\w*|clarifications?|doubts?|feedback|status of your)\b|\bfor (more|further) (info|information|details)\b/i;
const ASKS_FOR_CV = /\b(send|e-?mail|mail|share|forward|drop|submit)\b[^\n]{0,90}\b(resume|r[ée]sum[ée]|cv|curriculum vitae)s?\b/i;
const ASKS = [
  new RegExp(`\\b(send|e-?mail|mail|share|forward|drop|submit)\\b[^\\n]{0,90}\\b${DOCUMENT}\\b`, "i"),
  new RegExp(`\\b${DOCUMENT}\\b[^\\n]{0,70}\\b(to|at|on)\\b`, "i"),
  /\bapply\b[^\n]{0,60}\b(to|at|via|through|on|by)\b/i,
  // "Apply: careers@company.com"
  /\b(apply|applications?)(\s+here)?\s*[:\-–]\s*(e-?mail\s+)?[\w.+-]+@/i,
  /\b(interested|to apply)\b[^\n]{0,80}\b(send|e-?mail|mail|share|write|reach)\b/i,
];

const sentences = (text: string) =>
  text
    .split(/(?<=[.!?])\s+|\n+|;|\u2022/)
    .map(s => s.trim())
    .filter(Boolean);

/** A listing that takes applications through a form or only on a site is never emailed, whatever else it says. */
const BY_FORM =
  /forms\.gle|docs\.google\.com\/forms|\b(fill|complete|submit|apply|register)\b[^.\n]{0,50}\bgoogle forms?\b|\bgoogle forms?\b[^.\n]{0,30}\b(link|below)\b/i;
const ONLY_ELSEWHERE =
  /\b(apply|applications?|submit\w*|accepted)\b[^.\n]{0,50}\bonly\b[^.\n]{0,20}\b(through|via|on|at|using)\b[^.\n]{0,40}\b(form|link|portal|website|careers? page)\b/i;
export const appliesElsewhere = (text: string) => BY_FORM.test(text) || ONLY_ELSEWHERE.test(text);

export const isRefusedMailbox = (email: string) => REFUSED_LOCAL.test(email.split("@")[0]);

export function findEmails(text: string): {
  emails: FoundEmail[];
  rejected: Array<{ email: string; reason: string }>;
} {
  const parts = sentences(plainAddresses(text));
  const accepted = new Map<string, string>();
  const rejected = new Map<string, string>();
  const elsewhere = appliesElsewhere(text);

  parts.forEach((sentence, i) => {
    for (const match of sentence.match(EMAIL) ?? []) {
      const email = match.replace(/\.+$/, "").toLowerCase();
      // "Send your resume to:" and the address are often on two lines.
      const bare = sentence.replace(EMAIL, "").replace(/\b(e-?mail|mail|id|at)\b/gi, "").replace(/[^a-z]/gi, "");
      const context = bare.length < 12 && i > 0 ? `${parts[i - 1]} ${sentence}` : sentence;
      const other = OTHER_PURPOSE.find(([pattern]) => pattern.test(context));
      if (isRefusedMailbox(email)) {
        rejected.set(email, "That mailbox is not for applications.");
      } else if (other) {
        rejected.set(email, other[1]);
      } else if (elsewhere) {
        rejected.set(email, "It says to apply another way.");
      } else if (ENQUIRY.test(context) && !ASKS_FOR_CV.test(context)) {
        rejected.set(email, "It is for questions, not applications.");
      } else if (ASKS.some(pattern => pattern.test(context))) {
        accepted.set(email, context.slice(0, 300));
      } else {
        rejected.set(email, "The text doesn't ask for applications there.");
      }
    }
  });

  // One clear warning about an address outweighs another mention of it.
  for (const email of Array.from(rejected.keys())) {
    if (rejected.get(email) !== "The text doesn't ask for applications there.") accepted.delete(email);
    else if (accepted.has(email)) rejected.delete(email);
  }
  return {
    emails: Array.from(accepted, ([email, context]) => ({ email, context })),
    rejected: Array.from(rejected, ([email, reason]) => ({ email, reason })),
  };
}

/** A mailbox for anything at all. Only words asking for a CV there, or the company's own page, make it usable. */
const GENERAL = /^(info|contact(us)?|hello|hi|admin|office|mail|mailus|reception|connect|general)([._+-]|$)/i;
const NOT_BY_EMAIL = /\b(do not|don't|please no|never)\b[^.\n]{0,40}\b(send|e-?mail|mail)\b|not accept(ing)?\b[^.\n]{0,30}\be-?mail/i;
/** "Send your CV" with no address means the one shown beside the listing, unless it points elsewhere. */
const ELSEWHERE = /\b(portal|website|link|form|online|whats ?app|linkedin|naukri|walk)\b|https?:|www\./i;

/**
 * The address applications for this listing may go to, or null. `contact` is one
 * the source shows beside the listing without saying what it is for.
 */
export function applicationContact(
  description: string,
  contact?: string | null
): { email: string; basis: "asked" | "contact"; note: string } | null {
  if (appliesElsewhere(description)) return null;
  const beside = contact?.trim().toLowerCase() || "";
  const found = findEmails(description);
  const asked = found.emails.find(e => e.email === beside) ?? found.emails[0];
  if (asked) return { email: asked.email, basis: "asked", note: asked.context };
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(beside) || isRefusedMailbox(beside) || NOT_BY_EMAIL.test(description)) return null;
  if (found.rejected.some(r => r.email === beside && !r.reason.startsWith("The text doesn't ask"))) return null;
  const words = sentences(description).find(s => ASKS_FOR_CV.test(s) && !ELSEWHERE.test(s) && !s.match(EMAIL));
  if (words) return { email: beside, basis: "asked", note: words.slice(0, 300) };
  if (GENERAL.test(beside.split("@")[0])) return null;
  return { email: beside, basis: "contact", note: "The listing names it as the contact email." };
}

export function routeOf(text: string, emails: FoundEmail[], applyUrl: string): ApplicationRoute {
  if (emails.length) return "email";
  if (/\breferr?al\b|\bi can refer\b|\brefer you\b/i.test(text)) return "referral";
  if (applyUrl || /\bapply (here|now|online)\b|\bcareers? (page|site|portal)\b/i.test(text)) return "website";
  if (/\bDM\b|\bdirect message\b|\binbox me\b|\bmessage me\b|\bcomment ["'“]?interested/i.test(text)) return "dm";
  return "unclear";
}
