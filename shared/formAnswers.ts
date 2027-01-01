/**
 * What company forms ask besides plain details, answered only from what the
 * person said at setup. When a question isn't clearly one of these, it is left
 * for them. Nothing here is a guess.
 */
import { DETAIL_FIELDS } from "./cloudApply";
import type { Details } from "./details";

export type FormAnswer = {
  /** Pattern of the question, in small letters. */
  match: string;
  value: string;
  /** Other ways a form may word the same answer, best first. "=" in front means exactly that. */
  or?: string[];
  /** Only picked from the form's own choices, never typed. */
  choice?: boolean;
};

export type FormContext = {
  company: string;
  /** Companies named in the CV. */
  employers: string[];
  /** The job is in India, so "this country" means India. */
  inIndia: boolean;
  /** In a place they picked, or they would move. */
  placeOk: boolean;
};

const without = (words: string) => `(?!.*(${words}))`;
/** A question about another country is never answered with what is true for India. */
const ELSEWHERE = without("\\b(united states|usa?|u\\.s\\.?|uk|united kingdom|canada|australia|europe(an)?|eu|singapore|germany|ireland|japan|uae|emirates|dubai|saudi|qatar)\\b");
/** Agreeing to adverts, other jobs or legal terms is for the person. */
const NOT_PRIVACY = without("market|whatsapp|\\bsms\\b|text message|newsletter|talent (pool|community|network)|future|other (roles|jobs|positions)|arbitrat|background|criminal|keep my|retain|improve|collaborat");
const AGREE = ["I agree", "Agree", "I acknowledge", "Acknowledge", "I accept", "Accept", "I consent", "Consent", "Confirm", "I confirm", "I have read"];

const LEGAL = new Set(["pvt", "ltd", "private", "limited", "inc", "llc", "llp", "gmbh", "plc", "corp", "corporation", "company", "co", "the", "india", "technologies", "technology", "software", "solutions", "services", "group", "systems", "labs"]);
const words = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1 && !LEGAL.has(w));
/** Similar enough that "no, I never worked here" could be wrong. */
const mayBeSame = (a: string, b: string) => {
  const [x, y] = [words(a), words(b)];
  return !x.length || !y.length || x.some(w => y.includes(w)) || x.join("").includes(y.join("")) || y.join("").includes(x.join(""));
};

export const NONE = "None";

function neverWorkedThere(details: Details, { company, employers }: FormContext): FormAnswer[] {
  const other = details.pastCompanies?.trim();
  // Without their word that the list is whole, this stays their question.
  if (!other) return [];
  const all = [...employers, details.currentCompany ?? "", ...(other === NONE ? [] : other.split(","))].map(e => e.trim()).filter(e => e && !/^(fresher|none|no)$/i.test(e));
  const [name] = words(company);
  if (!name || all.some(e => mayBeSame(e, company))) return [];
  // They may not know that an old employer belongs to this one.
  const owned = all.length ? without("subsidiar|affiliat|group compan|acquired|parent compan|related entit") : "";
  return [{
    match: `^${without("relative|relation|family|friend|spouse|know any|visa|experience|how long|which|where")}${owned}(?=.*(\\b${name}|\\bhere\\b|\\bfor us\\b|\\bwith us\\b|our company|this company))(?=.*(previous|ever\\b|before|current|former|in the past)).*(work|employ)`,
    value: "No",
  }];
}

/** Forms offer levels where people write the name of their degree. */
function levelOf(degree = ""): string[] {
  if (/^ph\.?\s?d|doctor/i.test(degree)) return ["Doctorate", "PhD"];
  if (/^(m\.|m ?tech|m ?sc|m ?com|m ?ca|m ?ba|m ?a\b|m ?e\b|master|pg)/i.test(degree)) return ["Master", "Post graduate", "Postgraduate"];
  if (/^(b\.|b ?tech|b ?sc|b ?com|b ?ca|b ?ba|b ?a\b|b ?e\b|bachelor)/i.test(degree)) return ["Bachelor", "=Graduate", "Undergraduate"];
  if (/^diploma/i.test(degree)) return ["Diploma"];
  return [];
}

/** "Immediately" is 0 where a form asks for days. */
function noticeDays(text = ""): string | undefined {
  return /^immediate/i.test(text) ? "0" : /^(\d+) days$/i.exec(text)?.[1];
}

export function formAnswers(details: Details, context: FormContext): FormAnswer[] {
  const list: FormAnswer[] = [];
  const add = (value: string | undefined, match: string, rest: Omit<FormAnswer, "match" | "value"> = {}) => {
    if (value?.trim()) list.push({ match, value: value.trim(), ...rest });
  };

  if (context.inIndia) {
    add(details.needsVisa, `^${ELSEWHERE}${without("without")}(?=.*(require|need)).*(sponsor|\\bvisa\\b|work permit)`);
    add(details.workIndia, `^${ELSEWHERE}${without("without|sponsor")}.*((authori[sz]ed|eligible|legally|permitted|allowed).*\\bwork|(right|authori[sz]ation|permission) to work)`);
  }
  list.push(...neverWorkedThere(details, context));

  // "Yes, I can come to the office" is only true where they would live.
  if (context.placeOk || details.office === "No") {
    add(details.office, `^${without("shift|relocat|remote|from home|which|how many")}(?=.*(willing|able|\\bok\\b|okay|comfortable|open|can you|happy)).*(\\boffice|on-?site|hybrid|in[- ]person|to work from\\b)`);
  }
  add(details.shifts, `^${without("experience|have you worked|how (long|many)|which")}(?=.*(willing|able|\\bok\\b|okay|comfortable|open|can you|happy)).*\\bshifts?\\b`);

  const english = details.english;
  if (english) {
    add(english, "^(?=.*(level|proficien|fluency|rate)).*\\benglish\\b.*", { or: english === "Fluent" ? ["Advanced", "Professional", "Proficient"] : english === "Good" ? ["Intermediate", "Conversational"] : ["Beginner", "Elementary"] });
    add(english === "Fluent" ? "Yes" : "No", "^(are|do|can) you\\b.*\\b(fluent|fluently|proficient)\\b.*\\benglish\\b.{0,20}$");
    add(english === "Basic" ? "No" : "Yes", "^(are|do|can) you\\b.*\\b(speak|comfortable)\\b.*\\benglish\\b.{0,20}$");
  }

  add(details.privacyOk === "Yes" ? "Yes" : "", `^${NOT_PRIVACY}.*(privacy|personal (data|information)|data protection)`, { choice: true, or: AGREE });
  add(details.surveyOk === "Yes" ? "Prefer not" : "", "\\b(gender|sex|race|racial|ethnic\\w*|disabilit\\w*|veteran|pronouns?|sexual orientation|transgender|lgbtq\\w*)\\b", {
    choice: true,
    or: ["Decline", "do not wish", "don't wish", "do not want", "don't want", "rather not"],
  });
  // True for everyone here: they found the job in HexaCV.
  add("HexaCV", "how did you (first )?(hear|learn|find|come (across|to know))|where did you (hear|learn|find|see)", { or: ["=Job board", "=Job boards", "Online job board", "External job board", "Other job board", "Job site", "Job portal", "Other"] });

  if (/^india$/i.test(details.country ?? "")) add("Yes", "^are you (currently |presently )?(based|located|living|residing) in india\\b");

  // One question that asks for both gets both, or stays theirs.
  const pay = "(?=.*current)(?=.*(expected|expectation|desired)).*(\\bctc\\b|salary|compensation)";
  add(details.currentCtc && details.expectedCtc ? `Current: ${details.currentCtc}. Expected: ${details.expectedCtc}.` : "", `^${pay}`);
  const days = noticeDays(details.noticePeriod);
  if (days) add(days, "notice period.*\\b(in|number of|no of) days\\b|\\bdays\\b.{0,12}notice period", { or: [details.noticePeriod!] });

  for (const field of DETAIL_FIELDS) if (field.match) add(details[field.id], field.match.source, field.id === "degree" ? { or: levelOf(details.degree) } : {});
  return list;
}
