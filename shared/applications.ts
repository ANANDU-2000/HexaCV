/** Job applications: the tailored resume, what went with it, and where it stands. */
import { extractSkills } from "./skills";
import type { ResumeSection, SkillCategory } from "./types";

export const APPLICATION_STATUSES = [
  "draft",
  "ready",
  "applied",
  "replied",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  draft: "Preparing",
  ready: "Ready to apply",
  applied: "Applied",
  replied: "Replied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Not selected",
  withdrawn: "Withdrawn",
};

/** AI drafts per application, so one credit can't be run forever. */
export const MAX_DRAFTS = 3;
export const MAX_QUESTIONS = 5;
export const DEFAULT_QUESTIONS = [
  "Why are you a good fit for this role?",
  "Tell us about a project or piece of work you are proud of.",
];

export type ResumeChange = {
  /** "summary", "skills", "experience:<itemId>" or "project:<itemId>". */
  id: string;
  kind: "summary" | "skills" | "experience" | "project";
  itemId: string | null;
  label: string;
  before: string[];
  after: string[];
  accepted: boolean;
  /** Lines put back to the person's own words while the rest stays reworded, by place. */
  own?: number[];
};

export type AnswerDraft = { question: string; answer: string };

/** `edited` marks wording the person changed, which is never written over. */
export type ApplicationEmail = { subject: string; body: string; source: "ai" | "template"; edited?: boolean };

/** An email application: what became of the message. */
export type Delivery = {
  status: "scheduled" | "sent" | "failed" | "cancelled" | "check";
  to: string;
  /** Sent to the person's own inbox as a test, not to the employer. */
  test: boolean;
  at: string;
  messageId: string | null;
};

export type ApplicationJob = {
  title: string;
  company: string;
  location: string;
  applyUrl: string | null;
  description: string;
};

export type Application = {
  id: string;
  /** Set when the job came from the HexaCV job list. */
  jobId: string | null;
  job: ApplicationJob;
  resumeId: string;
  resumeTitle: string;
  /** The person picked this CV for this job, so it stays when they switch their main one. */
  ownCv?: boolean;
  /** The letter or answers hold the person's own wording, which a remake keeps. */
  ownLetter?: boolean;
  /** The CV's design. Missing on applications made before there was a choice. */
  templateId?: string;
  /** The resume as it was when the application started. */
  sections: ResumeSection[];
  status: ApplicationStatus;
  changes: ResumeChange[];
  coverLetter: string;
  answers: AnswerDraft[];
  email?: ApplicationEmail | null;
  delivery?: Delivery | null;
  draftedAt: string | null;
  /** The independent check didn't run on the latest draft. */
  unchecked?: boolean;
  draftCount: number;
  notes: string;
  /** yyyy-mm-dd */
  followUpDate: string | null;
  appliedAt: string | null;
  /** When the person marked that the employer wrote back. */
  repliedAt?: string | null;
  /** When a manual follow-up email was sent through the user's Gmail. */
  followUpSentAt?: string | null;
  /** yyyy-mm-ddThh:mm in the person's own time, as they typed it. */
  interviewAt: string | null;
  /** Why it ended or what was offered, in their words. */
  outcomeNote: string;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationSummary = Pick<
  Application,
  "id" | "status" | "followUpDate" | "appliedAt" | "interviewAt" | "updatedAt" | "delivery"
> & {
  title: string;
  company: string;
  location?: string;
  /** The CV it was started from, whether it was fitted to this job, and the email's subject. */
  cv?: string;
  fitted?: boolean;
  subject?: string | null;
};

type Content = ResumeSection["content"];

const LIST_KEYS = [
  ["skills", "skills"],
  ["experience", "experiences"],
  ["projects", "projects"],
  ["education", "educations"],
  ["certifications", "certifications"],
  ["achievements", "achievements"],
  ["languages", "languages"],
  ["references", "references"],
] as const;

/**
 * Saved resumes hold `{ sections }`; older ones may hold the flat parsed shape.
 * Both come out as sections whose list items all have an id.
 */
export function resumeSections(content: string): ResumeSection[] {
  let parsed: any;
  try {
    parsed = JSON.parse(content);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== "object") return [];
  let sections: ResumeSection[] = Array.isArray(parsed) ? parsed : parsed.sections;
  if (!Array.isArray(sections)) {
    const flat: Array<[ResumeSection["type"], Content]> = [
      ["header", { header: parsed.header }],
      ["summary", { summary: parsed.summary }],
      ...LIST_KEYS.map(([type, key]) => [type, { [key]: parsed[key] }] as [ResumeSection["type"], Content]),
    ];
    sections = flat
      .filter(([, c]) => Object.values(c).some(v => (Array.isArray(v) ? v.length : v)))
      .map(([type, c], i) => ({ id: type, type, order: i + 1, visible: true, content: c }));
  }
  const withIds = <T extends { id?: string }>(items: T[] | undefined) =>
    items?.map((item, i) => (item.id ? item : { ...item, id: String(i) }));
  return sections
    .filter(s => s && s.content)
    .map(s => ({
      ...s,
      content: {
        ...s.content,
        ...(s.content.experiences && { experiences: withIds(s.content.experiences) }),
        ...(s.content.projects && { projects: withIds(s.content.projects) }),
      },
    }));
}

/** One flat object with what the visible sections say. */
export function mergeContent(sections: ResumeSection[]): Content {
  return Object.assign({}, ...sections.filter(s => s.visible !== false).map(s => s.content));
}

/** A CV in either stored shape, as one object. The app saves a list of sections. */
export function flatCv(content: any): any {
  return Array.isArray(content?.sections) ? mergeContent(content.sections) : content;
}

/** The resume as plain text, leaving out name, phone, email and address. */
export function resumeText(content: Content): string {
  return [
    content.summary,
    ...(content.skills ?? []).flatMap(c => c.skills ?? []),
    ...(content.experiences ?? []).flatMap(e => [e.role, e.company, ...(e.description ?? [])]),
    ...(content.projects ?? []).flatMap(p => [p.name, p.description, ...(p.technologies ?? [])]),
    ...(content.educations ?? []).flatMap(e => [e.degree, e.field, e.institution]),
    ...(content.certifications ?? []).flatMap(c => [c.name, c.issuer]),
    ...(content.customSections ?? []).flatMap(c => (c.items ?? []).flatMap(i => [i.title, i.description])),
    ...(content.achievements ?? []),
  ]
    .filter(Boolean)
    .join("\n");
}

export function skillLines(categories: SkillCategory[]): string[] {
  return categories.map(c => `${c.category}: ${(c.skills ?? []).join(", ")}`);
}

/** Puts the skills a job names first. Nothing is added or removed. */
export function reorderSkills(categories: SkillCategory[], wanted: string[]): SkillCategory[] {
  const want = new Set(wanted.map(w => w.toLowerCase()));
  const has = (skill: string) => (want.has(skill.toLowerCase()) ? 1 : 0);
  // Groups with none of the job's skills drop below; the rest keep the person's
  // order, since counting plain words buries a specialist group.
  // The group's own name counts too: "LLM / GenAI" holds tools the word list doesn't know.
  const named = (c: SkillCategory) => ((c.skills ?? []).some(s => has(s)) || extractSkills(c.category).some(s => has(s)) ? 1 : 0);
  return categories
    .map(c => ({ ...c, skills: [...(c.skills ?? [])].sort((a, b) => has(b) - has(a)) }))
    .sort((a, b) => named(b) - named(a));
}

/** A reworded part as it reads now: the new lines, except the ones put back. */
export const keptLines = (change: ResumeChange): string[] =>
  change.accepted ? change.after.map((line, i) => (change.own?.includes(i) ? change.before[i] ?? line : line)) : change.before;

/** Whether one line uses the person's own words. */
export const ownWords = (change: ResumeChange, line: number) => !change.accepted || !!change.own?.includes(line);

/** Switches one line between the two wordings. With every line put back, the change is simply off. */
export function toggleLine(change: ResumeChange, line: number): ResumeChange {
  const differs = change.after.map((_, i) => i).filter(i => change.after[i] !== change.before[i]);
  const was = new Set(differs.filter(i => ownWords(change, i)));
  if (was.has(line)) was.delete(line);
  else was.add(line);
  const { own: _, ...rest } = change;
  const own = differs.filter(i => was.has(i));
  if (own.length === differs.length) return { ...rest, accepted: false };
  return { ...rest, accepted: true, ...(own.length && { own }) };
}

/** The sample CV people can try the editor with. It must never reach an employer. */
export function isSampleCv(sections: ResumeSection[]): boolean {
  const header = mergeContent(sections).header;
  return /\bdemo candidate\b/i.test(header?.name ?? "") || /@example\.(com|org|net)$|\.(test|invalid)$/i.test(header?.email?.trim() ?? "");
}

/** The resume to send: the snapshot with the changes the person kept. */
export function applyChanges(
  sections: ResumeSection[],
  changes: ResumeChange[],
  wantedSkills: string[]
): ResumeSection[] {
  const kept = new Map(changes.filter(c => c.accepted).map(c => [c.id, c]));
  return sections.map(section => {
    const content: Content = { ...section.content };
    const summary = kept.get("summary");
    if (summary && content.summary !== undefined) content.summary = keptLines(summary)[0];
    if (kept.has("skills") && content.skills) content.skills = reorderSkills(content.skills, wantedSkills);
    if (content.experiences) {
      content.experiences = content.experiences.map(item => {
        const change = kept.get(`experience:${item.id}`);
        return change ? { ...item, description: keptLines(change) } : item;
      });
    }
    if (content.projects) {
      content.projects = content.projects.map(item => {
        const change = kept.get(`project:${item.id}`);
        return change ? { ...item, description: keptLines(change).join("\n") } : item;
      });
    }
    return { ...section, content };
  });
}
