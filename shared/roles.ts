/** Treats the common spellings of one role as the same words. */
export function normalizeRole(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(front|back)[\s-]?end\b/g, "$1end")
    .replace(/\bfull[\s-]?stack\b/g, "fullstack")
    .replace(/\b(sde|swe)\b/g, "software engineer")
    .replace(/\b(developer|development)\b/g, "engineer");
}

export type RoleFamily =
  | "testing" | "sales" | "marketing" | "hr" | "accounts" | "design" | "data" | "content" | "teaching" | "support" | "software";

/** First match wins, so "Software Tester" is testing and "Python Trainer" is teaching. */
const FAMILIES: Array<[RoleFamily, RegExp]> = [
  ["testing", /\b(qa|quality assurance|tests?|tester|testing|sdet)\b/],
  ["sales", /\b(sales|business develop\w*|bde|account (executive|manager)|telecall\w*)\b/],
  ["marketing", /\b(marketing|seo|sem|social media)\b/],
  ["hr", /\b(hr|human resources?|recruit\w*|talent)\b/],
  ["accounts", /\b(accounts|accountant|accounting|finance|tally)\b/],
  ["design", /\b(designer|ui\/ux|ux|graphic)\b/],
  ["data", /\b(data (analyst|analytics|science|scientist|engineer\w*)|analytics|power bi|business intelligence|mis)\b/],
  ["content", /\b(content|writer|video|editor)\b/],
  ["teaching", /\b(trainer|faculty|instructor|teacher|tutor|lecturer|mentor|coordinator)\b/],
  ["support", /\b(support|help ?desk)\b/],
  [
    "software",
    /\b(software|developer|programmer|web|front[- ]?end|back[- ]?end|full[- ]?stack|mern|mean stack|react|angular|node|python|java|php|laravel|dot ?net|android|ios|flutter|system engineer|devops|cloud|machine learning|ai)\b|\.net\b/,
  ],
];

/** The line of work a title or target role belongs to, when it is plain. */
export const roleFamily = (title: string): RoleFamily | null =>
  FAMILIES.find(([, pattern]) => pattern.test(title.toLowerCase()))?.[0] ?? null;

/** Names employers use for one and the same job. Narrower than a line of work: a telecaller is not here with a sales executive. */
const JOB = "(executive|associate|assistant|officer|specialist|coordinator|representative|trainee|intern|analyst|fresher)s?";
const SAME_WORK: RegExp[] = [
  new RegExp(`\\b((business development|inside sales|sales|sales development) ${JOB}|bde|bda|bdr|sdr)\\b`),
  new RegExp(`\\b((hr|human resources?|recruitment|recruiting|talent acquisition) ${JOB}|recruiter)\\b`),
  new RegExp(`\\b(accountant|(accounts|accounting|finance|finance and accounts) ${JOB}|${JOB} finance and accounts)\\b`),
  new RegExp(`\\b(digital marketing|seo|social media|social media marketing|performance marketing) ${JOB}\\b`),
  /\b(data analyst|mis (executive|analyst)|(business intelligence|bi|power bi|reporting) analyst)\b/,
  /\b(software tester|(qa|quality assurance|software test|test) (engineer|tester|analyst))\b/,
  /\b(graphic|visual) designer\b/,
  /\b(ui ux|ux ui|ui|ux|product) designer\b/,
  new RegExp(`\\bcustomer (support|service|care|success) ${JOB}\\b`),
  /\b(technical|it|desktop) support (engineer|executive|associate|specialist)\b/,
  /\b(content writer|copy ?writer)\b/,
  // Compared after normalizeRole, where a developer is an engineer.
  /\b(software|web|fullstack|frontend) engineer\b/,
  /\b(software|fullstack|backend) engineer\b/,
];

/** True when two titles are names for the same job. */
export function sameWork(title: string, role: string): boolean {
  const plain = (text: string) => normalizeRole(text.toLowerCase().replace(/business development/g, "business growth")).replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/business growth/g, "business development");
  const [a, b] = [plain(title), plain(role)];
  return SAME_WORK.some(names => names.test(a) && names.test(b));
}

/** Job titles as Indian listings write them, for someone who would rather tap than type. */
const ROLE_NAMES: Record<RoleFamily, string[]> = {
  marketing: ["Digital Marketing Executive", "Social Media Executive", "SEO Executive", "Marketing Executive"],
  sales: ["Business Development Executive", "Sales Executive", "Inside Sales Executive", "Telecaller"],
  hr: ["HR Executive", "HR Recruiter"],
  accounts: ["Accountant", "Accounts Executive", "Finance Executive"],
  design: ["Graphic Designer", "UI/UX Designer"],
  data: ["Data Analyst", "MIS Executive"],
  content: ["Content Writer", "Video Editor"],
  teaching: ["Academic Coordinator", "Trainer"],
  support: ["Customer Support Executive", "Technical Support Engineer"],
  testing: ["Software Tester", "QA Engineer"],
  software: ["Software Developer", "Web Developer", "Frontend Developer", "Backend Developer", "Full Stack Developer"],
};
const STARTERS = ["Customer Support Executive", "Sales Executive", "HR Executive", "Accountant", "Digital Marketing Executive", "Software Developer", "Data Analyst", "Graphic Designer"];

/** Roles to offer: what they already named, its line of work, what their skills point to, then common ones. */
export function suggestRoles(named: string[], skills: string[], most = 10): string[] {
  // Google's ad tools are marketing work, whatever "analytics" means elsewhere.
  const families = [...named, ...skills.map(s => s.replace(/^google (ads|analytics)$/i, "marketing"))].map(roleFamily).filter(family => family !== null);
  // The line of work most of their skills sit in comes first, after the one they named.
  const byCount = Array.from(new Set(families)).sort((a, b) => families.filter(f => f === b).length - families.filter(f => f === a).length);
  const own = named.map(roleFamily).filter(family => family !== null);
  const seen = new Set<string>();
  return [...named, ...[...own, ...byCount].flatMap(family => ROLE_NAMES[family]), ...STARTERS]
    .filter(role => role && !seen.has(role.toLowerCase()) && seen.add(role.toLowerCase()))
    .slice(0, Math.max(most, named.length));
}
