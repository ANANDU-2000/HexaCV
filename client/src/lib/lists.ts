/** Ordering and filtering for the lists people keep: applications, saved jobs and practice answers. */
import type { ApplicationSummary } from "@shared/applications";
import { MAX_ATTEMPTS, type Interview, type InterviewTopic } from "@shared/career";

const words = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });
/** Entries without a date go last, whichever way the dates run. */
const dated = (a: string | null | undefined, b: string | null | undefined, newestFirst: boolean) =>
  !a || !b ? Number(!a) - Number(!b) : newestFirst ? b.localeCompare(a) : a.localeCompare(b);

export const APPLICATION_SORTS = [
  { id: "changed", label: "Last changed" },
  { id: "followUp", label: "Follow-up date" },
  { id: "applied", label: "Date applied" },
  { id: "company", label: "Company" },
] as const;
export type ApplicationSort = (typeof APPLICATION_SORTS)[number]["id"];

const followUp = (a: ApplicationSummary) => (a.status === "rejected" || a.status === "withdrawn" ? null : a.followUpDate);

export function sortApplications(list: ApplicationSummary[], by: ApplicationSort): ApplicationSummary[] {
  const compare: Record<ApplicationSort, (a: ApplicationSummary, b: ApplicationSummary) => number> = {
    changed: (a, b) => dated(a.updatedAt, b.updatedAt, true),
    followUp: (a, b) => dated(followUp(a), followUp(b), false),
    applied: (a, b) => dated(a.appliedAt, b.appliedAt, true),
    company: (a, b) => words(a.company, b.company),
  };
  return [...list].sort(compare[by]);
}

export const SAVED_SORTS = [
  { id: "newest", label: "Newest saved" },
  { id: "oldest", label: "Oldest saved" },
  { id: "role", label: "Role" },
  { id: "company", label: "Company" },
] as const;
export type SavedSort = (typeof SAVED_SORTS)[number]["id"];
export type SavedState = "all" | "open" | "closed";

type Saved = { title: string; company: string; location: string; savedAt: string; open: boolean };

export function filterSaved<T extends Saved>(jobs: T[], search: string, state: SavedState): T[] {
  const wanted = search.trim().toLowerCase();
  return jobs.filter(
    job =>
      (state === "all" || job.open === (state === "open")) &&
      `${job.title} ${job.company} ${job.location}`.toLowerCase().includes(wanted)
  );
}

export function sortSaved<T extends Saved>(jobs: T[], by: SavedSort): T[] {
  const compare: Record<SavedSort, (a: T, b: T) => number> = {
    newest: (a, b) => dated(a.savedAt, b.savedAt, true),
    oldest: (a, b) => dated(a.savedAt, b.savedAt, false),
    role: (a, b) => words(a.title, b.title),
    company: (a, b) => words(a.company, b.company),
  };
  return [...jobs].sort(compare[by]);
}

export type RetryAnswer = { setId: string; index: number; topic: InterviewTopic; question: string; rating: number; improve: string };

/** The lowest rated practice answers with a try left, worst first. Ratings are the ones already given. */
export const answersToRetry = (sets: Interview[], most = 3): RetryAnswer[] =>
  sets
    .flatMap(set =>
      set.questions.flatMap((q, index) =>
        q.feedback && q.feedback.rating <= 3 && q.attempts < MAX_ATTEMPTS
          ? [{ setId: set.id, index, topic: set.topic, question: q.question, rating: q.feedback.rating, improve: q.feedback.improvements[0] ?? "" }]
          : []
      )
    )
    .sort((a, b) => a.rating - b.rating)
    .slice(0, most);
