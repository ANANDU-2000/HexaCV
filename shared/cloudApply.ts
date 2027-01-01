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
  type: "text" | "select" | "combo" | "radio" | "checkbox";
  options: string[];
};

export type CloudAnswer = { label: string; value: string };

export const answerKey = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 80);

export type CloudStatus = "review" | "sending" | "sent" | "unconfirmed" | "handover";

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
  updatedAt: string;
};

export type CloudSettings = {
  enabled: boolean;
  /** Browser hours everyone shares in a month. */
  monthlyHours: number;
  /** Browser runs everyone shares in a day. */
  dailyRuns: number;
  /** Most browser runs for one person in a day, previews included. */
  userDailyRuns: number;
  /** Applications a person without a pass can send, in all. */
  freeTotal: number;
  /** yyyy-mm-dd, shown to the admin. */
  trialEndsAt: string;
};

export const DEFAULT_CLOUD_SETTINGS: CloudSettings = {
  enabled: true,
  monthlyHours: 225,
  dailyRuns: 250,
  userDailyRuns: 15,
  freeTotal: 3,
  trialEndsAt: "",
};
