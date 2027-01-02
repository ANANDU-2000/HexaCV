/** Cloud apply: a browser in the cloud fills an employer's form, and the person approves before it sends. */

const FORM_HOSTS: Record<string, (path: string) => string> = {
  "boards.greenhouse.io": path => path,
  "job-boards.greenhouse.io": path => path,
  "job-boards.eu.greenhouse.io": path => path,
  "jobs.lever.co": path => (/\/apply$/.test(path) ? path : `${path}/apply`),
  "jobs.eu.lever.co": path => (/\/apply$/.test(path) ? path : `${path}/apply`),
  "jobs.ashbyhq.com": path => (/\/application$/.test(path) ? path : `${path}/application`),
};

/** Only these sites. Job portals are left out: they can block the person's account. */
export const isFormHost = (host: string) => host in FORM_HOSTS;

/** The page with the application form for a listing, or null when cloud apply can't do it. */
export function formUrl(applyUrl: string | null | undefined): string | null {
  try {
    const url = new URL(applyUrl ?? "");
    if (url.protocol !== "https:" || url.port || url.username || !isFormHost(url.hostname)) return null;
    url.pathname = FORM_HOSTS[url.hostname](url.pathname.replace(/\/+$/, ""));
    return url.toString();
  } catch {
    return null;
  }
}

/** One question the form requires and nothing we know answers. */
export type CloudQuestion = {
  label: string;
  /** A "date" is answered as 2027-02-01. */
  type: "text" | "date" | "select" | "combo" | "radio" | "checkbox";
  options: string[];
};

export type CloudAnswer = { label: string; value: string };

export const answerKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 80);

/** "filling" and "sending" are running now. "failed": nothing was sent, and it can be tried again. */
export type CloudStatus = "filling" | "failed" | "review" | "sending" | "sent" | "unconfirmed" | "handover";

/** What our browser is doing in the form right now, in this order. */
export const FORM_STEPS = ["open", "cv", "answers", "check", "send"] as const;
export type FormStep = (typeof FORM_STEPS)[number];
/** `done` of `total` questions have an answer, once the form has been read. */
export type FormProgress = { step: FormStep; done?: number; total?: number };
/** A run that is going on now. `since` is when it was asked for. */
export type FormLive = { since: string; submit: boolean; progress: FormProgress | null };

/** Everything that can stop a form: a word for the list, and what happened with what to do about it. */
export const STOPS = {
  captcha: { label: "Robot check", note: "This company checks that you are a person. Nothing was sent. Open its page and finish there." },
  signin: { label: "Sign in", note: "This company asks you to sign in first. Nothing was sent. Open its page and apply there." },
  elsewhere: { label: "Own site", note: "This company takes applications on its own website. Nothing was sent. Apply there." },
  closed: { label: "Job closed", note: "The company closed this job. Nothing was sent. Pick another one." },
  nocv: { label: "Finish it", note: "This form has no place we could put your CV. Nothing was sent. Finish it on the company's page." },
  nobutton: { label: "Finish it", note: "We couldn't find the Submit button. Nothing was sent. Finish it on the company's page." },
  refused: { label: "Finish it", note: "The company's page did not accept the form and asked for more. Finish it there." },
  code: { label: "Code needed", note: "The company emailed you a code to finish, and Hexa can't enter codes yet. Look for that email, then apply on its page." },
  unsure: { label: "Check email", note: "Submit was pressed but the company's page didn't confirm it. Look for its email before you apply again." },
  page: { label: "Try again", note: "The company's page didn't open. Nothing was sent. Try again later." },
  slow: { label: "Try again", note: "The company's page was too slow. Nothing was sent. Try again later." },
  cut: { label: "Try again", note: "Our browser stopped. Nothing was sent. Try again." },
} as const;
export type FormStop = keyof typeof STOPS;
export const FORM_STOPS = Object.keys(STOPS) as [FormStop, ...FormStop[]];

export type CloudApplication = {
  id: string;
  userId: string;
  applicationId: string;
  title: string;
  company: string;
  url: string;
  status: CloudStatus;
  questions: CloudQuestion[];
  cvAttached: boolean;
  /** Why it can't be sent from here, or what happened. */
  note: string | null;
  stop?: FormStop | null;
  updatedAt: string;
  /** Set while our own browser has it. */
  runId?: string;
};

export type CloudSettings = {
  enabled: boolean;
  /** Who sees "Apply for me". */
  who: "admins" | "everyone";
  /** "own": our browser on Google Cloud first, CloudBrowser when it can't open or its hours are used. */
  provider: "cloudbrowser" | "own";
  /** Hours our own browser may run in a month. About 50 are free. */
  ownMonthlyHours: number;
  /** CloudBrowser hours everyone shares in a month. 0: it is never used. */
  monthlyHours: number;
  /** Browser runs everyone shares in a day. */
  dailyRuns: number;
  /** Most browser runs for one person in a day, previews included. */
  userDailyRuns: number;
  /** yyyy-mm-dd, shown to the admin. */
  trialEndsAt: string;
};

export const DEFAULT_CLOUD_SETTINGS: CloudSettings = {
  enabled: true,
  who: "admins",
  provider: "own",
  ownMonthlyHours: 45,
  monthlyHours: 0,
  dailyRuns: 250,
  userDailyRuns: 15,
  trialEndsAt: "",
};

/**
 * What company forms ask most, set up once. `match` finds the question on a form.
 * Personal questions (gender, disability and the like) have no answer here: with
 * the person's yes, the form's own "prefer not to say" is picked, never a guess.
 */
export type DetailField = {
  id: string;
  label: string;
  group: "About you" | "Work" | "What you agree to" | "Education" | "Links";
  /** Left out where the answer depends on the job too: see formAnswers. */
  match?: RegExp;
  options?: string[];
  hint?: string;
  required?: boolean;
};

const YES_NO = ["Yes", "No"];

export const DETAIL_FIELDS: DetailField[] = [
  { id: "phone", group: "About you", label: "Phone number", required: true, match: /\b(phone|mobile|contact number|whatsapp number)\b/ },
  { id: "city", group: "About you", label: "Current city", required: true, match: /\b(current (city|location)|where are you (currently )?(based|located))\b|^(city|location)\b/ },
  { id: "address", group: "About you", label: "Home address", hint: "House, street and area", match: /^(home |street |current |permanent |residential |mailing |full )?address\b(?!.*(email|line [2-9]))/ },
  { id: "state", group: "About you", label: "State", hint: "Kerala", match: /^(state|province)\b/ },
  { id: "pin", group: "About you", label: "PIN code", hint: "682001", match: /\b(pin|zip|postal)( ?\/ ?\w+)? ?code\b|^post ?code/ },
  { id: "country", group: "About you", label: "Country", required: true, hint: "India", match: /^country\b|country of residence|(which|what|the) country.*(based|located|\blive|reside)/ },
  { id: "relocate", group: "About you", label: "Willing to move for a job?", options: YES_NO, match: /(willing|open|able) to relocat/ },
  // The country is part of the question, so this never answers for another one.
  { id: "workIndia", group: "Work", label: "Allowed to work in India?", options: YES_NO, match: /^(?!.*(without|sponsor)).*(authori[sz]ed|eligible|legally|permit).*work.*\bindia\b/ },
  { id: "needsVisa", group: "Work", label: "Need a visa to work in India?", options: YES_NO },
  { id: "office", group: "Work", label: "Can work from an office?", options: YES_NO },
  { id: "shifts", group: "Work", label: "Can work night or changing shifts?", options: YES_NO },
  { id: "english", group: "Work", label: "Your English", options: ["Basic", "Good", "Fluent"] },
  { id: "pastCompanies", group: "Work", label: "Past employers not in your CV", hint: "None, or their names" },
  { id: "experience", group: "Work", label: "Years of experience", required: true, hint: "0 if you're a fresher", match: /\b(total|overall) (years of )?(work )?experience\b|^(total )?years of (work |professional )?experience ?\??$|^total (professional |work )?experience\b|how many years of (total |professional |work )?experience (do )?you have ?\??$/ },
  { id: "currentCompany", group: "Work", label: "Current company", hint: "Fresher, if none", match: /^(?!.*(agreement|restrict|non-?compete|relat|famil)).*(current|most recent|current or previous)\)? (company|employer|organi[sz]ation)/ },
  { id: "currentTitle", group: "Work", label: "Current job title", match: /(current|most recent|current or previous)\)? (job )?(title|designation|role|position)/ },
  { id: "currentCtc", group: "Work", label: "Current pay per year", hint: "Like 4.5 LPA, or 0", match: /current (annual |fixed )?(ctc|salary|compensation)/ },
  { id: "expectedCtc", group: "Work", label: "Expected pay per year", required: true, hint: "Like 6 LPA", match: /(expected|desired) (annual |fixed |total )?(ctc|salary|compensation)|(salary|compensation|ctc) expectations?/ },
  { id: "noticePeriod", group: "Work", label: "Notice period", required: true, options: ["Immediately", "15 days", "30 days", "60 days", "90 days"], match: /^(?!.*non-?compete).*notice period|(how soon|when) can you (join|start)/ },
  { id: "degree", group: "Education", label: "Highest degree", hint: "B.Tech, BCA, MBA", match: /highest (level of )?(education|qualification|degree)|^degree\b/ },
  { id: "college", group: "Education", label: "College or university", match: /^(school|college|university)\b|name of (your )?(college|university|institute)/ },
  { id: "gradYear", group: "Education", label: "Year you finished", hint: "2026", match: /(graduation|passing) year|year of (graduation|passing)/ },
  { id: "linkedin", group: "Links", label: "LinkedIn link", match: /linkedin/ },
  { id: "github", group: "Links", label: "GitHub link", match: /github/ },
  { id: "website", group: "Links", label: "Website or portfolio", match: /portfolio(?! compan)|personal website|^website\b/ },
  { id: "privacyOk", group: "What you agree to", label: "Accept a company's privacy notice for me", options: YES_NO },
  { id: "surveyOk", group: "What you agree to", label: "Pick \"prefer not to say\" on personal questions", options: YES_NO },
];

/** What "I'm a fresher" fills in. */
export const FRESHER_DETAILS: Record<string, string> = { experience: "0", currentCompany: "Fresher", currentTitle: "Fresher", currentCtc: "0", noticePeriod: "Immediately" };

export const detailsComplete = (details: Record<string, string>) => DETAIL_FIELDS.every(f => !f.required || !!details[f.id]?.trim());
