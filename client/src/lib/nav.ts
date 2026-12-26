/** Which main section a page belongs to, so the sidebar and the phone tabs agree. */
export const SECTION_LABEL = {
  today: "Today",
  jobs: "Jobs",
  saved: "Saved jobs",
  recommended: "Recommended",
  gaps: "Career gaps",
  interview: "Interview practice",
  assistant: "Assistant",
  applications: "Applications",
  autoApply: "Auto Apply",
  cv: "CV Studio",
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

export function sectionFor(path: string): Section | null {
  const pathname = path.split(/[?#]/)[0];
  return RULES.find(([, pattern]) => pattern.test(pathname))?.[0] ?? null;
}
