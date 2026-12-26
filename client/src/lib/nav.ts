/** Which page this is, and which of the five menu entries it sits under. */
export const SECTION_LABEL = {
  today: "Home",
  jobs: "Find Jobs",
  saved: "Saved jobs",
  recommended: "Recommended",
  gaps: "Career gaps",
  interview: "Interview practice",
  assistant: "Assistant",
  applications: "Applications",
  autoApply: "Auto Apply",
  cv: "My CV",
  profile: "Career profile",
  billing: "Plan & billing",
  settings: "Settings",
  admin: "Admin",
} as const;

export type Section = keyof typeof SECTION_LABEL;

const RULES: [Section, RegExp][] = [
  ["today", /^\/dashboard\/?$/],
  ["jobs", /^\/jobs(\/|$)/],
  ["saved", /^\/saved(\/|$)/],
  ["recommended", /^\/recommended(\/|$)/],
  ["gaps", /^\/gaps(\/|$)/],
  ["interview", /^\/interview(\/|$)/],
  ["assistant", /^\/assistant(\/|$)/],
  ["applications", /^\/(applications|apply)(\/|$)/],
  ["autoApply", /^\/auto-apply(\/|$)/],
  ["cv", /^\/(cv|builder)(\/|$)|^\/dashboard\/(ats|analyzer|jd-analyzer|matcher|optimizer|cover-letter|builder)(\/|$)/],
  ["profile", /^\/profile(\/|$)/],
  ["billing", /^\/(dashboard\/)?billing(\/|$)/],
  ["settings", /^\/dashboard\/settings(\/|$)/],
  ["admin", /^\/(admin|url|dashboard\/admin)(\/|$)/],
];

export type MenuEntry = "home" | "jobs" | "applications" | "cv" | "settings" | "admin";

const MENU_OF: Record<Section, MenuEntry> = {
  today: "home",
  jobs: "jobs",
  saved: "jobs",
  recommended: "jobs",
  applications: "applications",
  gaps: "applications",
  interview: "applications",
  cv: "cv",
  assistant: "cv",
  autoApply: "settings",
  profile: "settings",
  billing: "settings",
  settings: "settings",
  admin: "admin",
};

export const menuFor = (section: Section | null): MenuEntry | null => (section ? MENU_OF[section] : null);

export function sectionFor(path: string): Section | null {
  const pathname = path.split(/[?#]/)[0];
  return RULES.find(([, pattern]) => pattern.test(pathname))?.[0] ?? null;
}
