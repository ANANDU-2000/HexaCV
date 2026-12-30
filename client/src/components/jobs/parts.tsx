/** Small pieces shared by the job screens. */
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { isDirectAts, type JobMatch, type JobSummary } from "@shared/jobs";
import { freshnessOf } from "@shared/freshness";
import { AlertTriangle, Bookmark, Check, HelpCircle, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

export const WORK_MODE_LABEL = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", unknown: "Not stated" };
const LEVEL_LABEL = { intern: "Internship", entry: "Entry level", mid: "Mid level", senior: "Senior", unknown: null };

export const selectClass =
  "h-11 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ago(iso: string): string {
  const days = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** "Posted" only when the source gave a date; otherwise when we first saw it. */
export const listedWhen = (job: JobSummary) =>
  job.postedAt ? `Posted ${ago(job.postedAt)}` : `Found ${ago(job.firstSeenAt)}`;

const NOTABLE = ["Very recent", "Check it's still open"];

export function Chip({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "have" | "missing" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs",
        tone === "have" && "border-primary/30 bg-primary/10 text-primary",
        tone === "missing" && "border-dashed border-border text-muted-foreground",
        tone === "plain" && "border-border bg-muted text-foreground"
      )}
    >
      {children}
    </span>
  );
}

export function ToggleChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        pressed ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"
      )}
    >
      {children}
    </button>
  );
}

export function skillSummary(match: JobMatch): string | null {
  const total = match.matched.length + match.missing.length;
  return total ? `You have ${match.matched.length} of ${total} skills named in this listing` : null;
}

/** Save from the list, without opening the job. Accounts only. */
function SaveJob({ job }: { job: JobSummary }) {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const saved = trpc.jobs.saved.useQuery(undefined, { enabled: !!user });
  const options = {
    onSuccess: () => Promise.all([utils.jobs.saved.invalidate(), utils.jobs.get.invalidate({ id: job.id })]),
    onError: (error: { message: string }) => toast.error(error.message),
  };
  const save = trpc.jobs.save.useMutation(options);
  const unsave = trpc.jobs.unsave.useMutation(options);
  if (!user) return null;
  const isSaved = !!saved.data?.some(item => item.jobId === job.id);
  return (
    <Button
      type="button"
      variant="ghost"
      className="h-11 w-11 p-0"
      aria-pressed={isSaved}
      aria-label={`Save ${job.title} at ${job.company}`}
      disabled={saved.isLoading || save.isPending || unsave.isPending}
      onClick={() => (isSaved ? unsave : save).mutate({ id: job.id })}
    >
      <Bookmark className={cn("h-5 w-5", isSaved && "fill-current text-primary")} aria-hidden />
    </Button>
  );
}

export function JobCard({
  job,
  match,
  href = `/jobs/${job.id}`,
  selected = false,
}: {
  job: JobSummary;
  match: JobMatch | null;
  href?: string;
  selected?: boolean;
}) {
  const differs = match?.checks.filter(c => c.status === "differs") ?? [];
  const summary = match && skillSummary(match);
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary/40",
        selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"
      )}
    >
      <Link
        href={href}
        aria-current={selected ? "true" : undefined}
        className="block p-4 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <h2 className="font-display text-lg leading-snug text-foreground">{job.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {job.company} · {job.location}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {isDirectAts(job.source) && (
            <Chip tone="have">
              <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden /> Direct ATS
            </Chip>
          )}
          {job.workMode !== "unknown" && <Chip>{WORK_MODE_LABEL[job.workMode]}</Chip>}
          {LEVEL_LABEL[job.level] && <Chip>{LEVEL_LABEL[job.level]}</Chip>}
          {job.minYears !== null ? <Chip>{job.minYears}+ yrs</Chip> : <Chip tone="missing">Experience not stated</Chip>}
          {job.salary ? <Chip>{job.salary}</Chip> : <Chip tone="missing">Pay not stated</Chip>}
          {NOTABLE.includes(freshnessOf(job.postedAt).label) && <Chip>{freshnessOf(job.postedAt).label}</Chip>}
          {!!job.cautionFlags?.length && (
            <Chip tone="missing">
              <AlertTriangle className="mr-1 h-3.5 w-3.5 text-warning" aria-hidden /> Verify employer
            </Chip>
          )}
        </div>
        {summary && <p className="mt-3 text-sm font-medium text-primary">{summary}</p>}
        {differs.map(check => (
          <p key={check.label} className="mt-1 text-sm text-muted-foreground">
            {check.label}: {check.detail}
          </p>
        ))}
        <p className="mt-3 text-xs text-muted-foreground">{listedWhen(job)}</p>
      </Link>
      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2">
        <span className="text-xs text-muted-foreground">{job.walkIn ? "Walk-in drive" : job.applyEmail ? "Apply by email" : "Apply on the employer's site"}</span>
        <div className="flex shrink-0 items-center gap-1">
          <SaveJob job={job} />
          <Button asChild variant="outline" className="h-11">
            <Link href={`/apply/new?job=${job.id}`} aria-label={`Prepare an application for ${job.title} at ${job.company}`}>
              Prepare
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function MatchChecks({ match }: { match: JobMatch }) {
  const icons = {
    meets: <Check className="h-4 w-4 shrink-0 text-primary" aria-label="Meets" />,
    differs: <X className="h-4 w-4 shrink-0 text-destructive" aria-label="Differs" />,
    unknown: <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Unknown" />,
  };
  return (
    <ul className="space-y-2">
      {match.checks.map(check => (
        <li key={check.label} className="flex items-start gap-2 text-sm">
          <span className="mt-0.5">{icons[check.status]}</span>
          <span>
            <span className="font-medium">{check.label}.</span> {check.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** For pages that only make sense with an account. */
export function SignInPrompt({ title, body }: { title: string; body: string }) {
  const { loading } = useAuth();
  const [location] = useLocation();
  if (loading) return null;
  return (
    <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6 text-center">
      <h2 className="font-display text-xl">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      <Button asChild className="mt-5 h-11 w-full">
        <a href={getLoginUrl(location)}>Log in or sign up</a>
      </Button>
    </div>
  );
}
