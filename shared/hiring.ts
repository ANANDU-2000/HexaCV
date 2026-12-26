/** Hiring posts a person adds, and how each one asks to be applied to. */
import type { JobLevel, WorkMode } from "./jobs";

export type ApplicationRoute = "email" | "website" | "referral" | "dm" | "unclear";

export const ROUTE_LABEL: Record<ApplicationRoute, string> = {
  email: "Asks for your CV by email",
  website: "Apply on a website",
  referral: "Referral",
  dm: "Message the recruiter",
  unclear: "No clear way to apply",
};

export type FoundEmail = {
  email: string;
  /** The words around the address that decided it. */
  context: string;
};

const ROLE_NOUN = /\b(engineer|developer|manager|executive|designer|analyst|scientist|advocate|writer|intern|accountant|consultant|specialist|architect|associate|officer|recruiter|marketer|director|lead|assistant|administrator|tester|editor)s?\b/i;

/** The separate roles a title lists, or none when it names just one. */
export function rolesIn(title: string): string[] {
  const roles = title
    .split(/(?:\s*(?:,|\||;|\+|&|\/)\s*|\s+(?:and|or)\s+)(?![^()]*\))/i)
    .map(part => part.trim())
    .filter(part => ROLE_NOUN.test(part));
  return roles.length > 1 ? roles : [];
}

export type PostDetails = {
  title: string;
  company: string;
  location: string;
  /** As the post words it, or "". */
  deadline: string;
  salary: string;
  applyUrl: string;
};

export type PostAnalysis = PostDetails & {
  route: ApplicationRoute;
  /** Addresses the post gives for applications. */
  emails: FoundEmail[];
  /** Other addresses, and why a CV should not go to them. */
  rejected: Array<{ email: string; reason: string }>;
  minYears: number | null;
  skills: string[];
  urgent: boolean;
  freshers: boolean;
};

export type HiringPost = PostDetails & {
  id: string;
  /** The post exactly as the person pasted it. */
  text: string;
  sourceUrl: string;
  /** The day the post went up, if the person knows it (yyyy-mm-dd). */
  postedOn: string | null;
  route: ApplicationRoute;
  email: string | null;
  /** "post": the post gives it for applications. "added": the person supplied and confirmed it. */
  emailSource: "post" | "added" | null;
  cities: string[];
  workMode: WorkMode;
  level: JobLevel;
  minYears: number | null;
  skills: string[];
  createdAt: string;
};
