/** Which page this is, and which of the four places it sits under. */
export const SECTION_LABEL = {
  today: "Home",
  onboarding: "Get started",
  jobs: "Jobs",
  me: "Me",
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
  ["onboarding", /^\/onboarding(\/|$)/],
  ["jobs", /^\/jobs(\/|$)/],
  ["me", /^\/me(\/|$)/],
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

/** The four places, the tools Hexa opens, and admin. */
export type MenuEntry = "home" | "jobs" | "cv" | "me" | "hexa" | "admin";

const MENU_OF: Record<Section, MenuEntry> = {
  today: "home",
  onboarding: "home",
  jobs: "jobs",
  applications: "home",
  cv: "cv",
  me: "me",
  autoApply: "me",
  profile: "me",
  billing: "me",
  settings: "me",
  gaps: "hexa",
  interview: "hexa",
  assistant: "hexa",
  admin: "admin",
};

export const menuFor = (section: Section | null): MenuEntry | null => (section ? MENU_OF[section] : null);

export function sectionFor(path: string): Section | null {
  const pathname = path.split(/[?#]/)[0];
  return RULES.find(([, pattern]) => pattern.test(pathname))?.[0] ?? null;
}
