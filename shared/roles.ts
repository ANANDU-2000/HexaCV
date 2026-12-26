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
