/**
 * Google Analytics 4, only after the visitor says yes. Before that nothing is
 * loaded and nothing is sent. Events never carry names, emails, search words,
 * CV text or record ids. Event list: docs/ANALYTICS.md.
 */
const ID: string = import.meta.env.VITE_GA_MEASUREMENT_ID ?? "";
export const analyticsAvailable = /^G-[A-Z0-9]+$/.test(ID);

const KEY = "hexacv_analytics_consent";
export type Consent = "granted" | "denied";

export type AnalyticsEvent =
  | "sign_up_start"
  | "sign_up"
  | "login"
  | "cv_upload"
  | "profile_saved"
  | "job_search"
  | "job_view"
  | "job_save"
  | "application_created"
  | "application_applied"
  | "ai_generate"
  | "begin_checkout"
  | "purchase";

/** The path with record ids taken out. */
export function cleanPath(path: string): string {
  const plain = path.split(/[?#]/)[0] || "/";
  return plain.replace(/^\/(jobs|applications)\/[^/]+/, "/$1/:id");
}

/** The address as reported: campaign tags survive, searches and ids do not. */
export function cleanLocation(origin: string, path: string, search: string): string {
  const tags = new URLSearchParams(
    Array.from(new URLSearchParams(search)).filter(([key]) => /^utm_(source|medium|campaign|term|content)$/.test(key))
  ).toString();
  return `${origin}${cleanPath(path)}${tags ? `?${tags}` : ""}`;
}

/** The event that a finished server action stands for, if any. */
export function mutationEvent(path: string): { name: AnalyticsEvent; params?: Record<string, string> } | null {
  const named: Record<string, AnalyticsEvent> = {
    "resume.parse": "cv_upload",
    "profile.save": "profile_saved",
    "jobs.save": "job_save",
    "applications.create": "application_created",
  };
  if (named[path]) return { name: named[path] };
  if (path === "jobs.explain") return { name: "ai_generate", params: { kind: "match_explanation" } };
  if (path === "applications.draft") return { name: "ai_generate", params: { kind: "application_draft" } };
  // The keyword check is a read, not something generated, and a rating is feedback.
  const [router, procedure] = path.split(".");
  if (router === "ai" && procedure !== "calculateScore" && procedure !== "submitEvaluation") {
    return { name: "ai_generate", params: { kind: procedure } };
  }
  return null;
}

export function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

let started = false;
let previousLocation = "";

// gtag.js expects the arguments object itself, not an array.
function gtag(..._args: unknown[]) {
  window.dataLayer!.push(arguments);
}

function setDisabled(disabled: boolean) {
  (window as unknown as Record<string, boolean>)[`ga-disable-${ID}`] = disabled;
}

function start() {
  if (!analyticsAvailable) return;
  setDisabled(false);
  if (started) {
    gtag("consent", "update", { analytics_storage: "granted" });
    return;
  }
  started = true;
  window.dataLayer = window.dataLayer ?? [];
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted",
  });
  gtag("js", new Date());
  gtag("set", { page_location: cleanLocation(location.origin, location.pathname, location.search) });
  gtag("config", ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.appendChild(script);
}

function stop() {
  setDisabled(true);
  if (started) gtag("consent", "update", { analytics_storage: "denied" });
  const domains = ["", location.hostname, `.${location.hostname.replace(/^www\./, "")}`];
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (name !== "_ga" && !name.startsWith("_ga_")) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
}

const allowed = () => started && readConsent() === "granted";

export function track(name: AnalyticsEvent, params: Record<string, unknown> = {}) {
  if (allowed()) gtag("event", name, params);
}

export function pageView() {
  if (!allowed()) return;
  const here = cleanLocation(location.origin, location.pathname, location.search);
  gtag("set", {
    page_location: here,
    page_title: cleanPath(location.pathname),
    page_referrer: previousLocation || document.referrer.split("?")[0],
  });
  previousLocation = here;
  gtag("event", "page_view");
}

// --- The consent banner ---

let reopened = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const bannerNeeded = () => analyticsAvailable && (reopened || readConsent() === null);

export function openConsentBanner() {
  reopened = true;
  notify();
}

export function setConsent(value: Consent) {
  const before = readConsent();
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Without storage the choice lasts until the page closes, and counts as no.
  }
  reopened = false;
  if (value === "granted") {
    start();
    if (before !== "granted") pageView();
  } else {
    stop();
  }
  notify();
}

// Someone who accepted earlier is counted from the first screen.
if (typeof window !== "undefined" && readConsent() === "granted") start();
