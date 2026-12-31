/** Small pieces shared by the job screens. */
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { FIT_LABEL, fitOf, type Fit } from "@/lib/fit";
import { isDirectAts, type JobMatch, type JobSummary } from "@shared/jobs";
import { freshnessOf } from "@shared/freshness";
import { AlertTriangle, Bookmark, Check, CircleSlash2, HelpCircle, X } from "lucide-react";
import { EmptyArt } from "@/shared/ui/Illustrations";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

export const WORK_MODE_LABEL = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", unknown: "Not stated" };
const LEVEL_LABEL = { intern: "Internship", entry: "Entry level", mid: "Mid level", senior: "Senior", unknown: null };

export const selectClass =
  "h-11 rounded-lg border border-input bg-card px-3 text-base md:text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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

/** A fact or a skill. Never pressable; ToggleChip is. */
export function Chip({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "have" | "missing" }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        tone === "have" && "border-transparent bg-primary-soft text-primary-dark",
        tone === "missing" && "border-dashed border-input text-muted-foreground",
        tone === "plain" && "border-transparent bg-muted text-foreground"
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
        "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        pressed ? "border-primary bg-accent-soft font-medium text-primary-dark" : "border-input bg-card text-foreground hover:bg-muted"
      )}
    >
      {pressed && <Check className="size-4" aria-hidden />}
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
      <Bookmark className={cn("h-5 w-5", isSaved && "hx-pop fill-current text-primary")} aria-hidden />
    </Button>
  );
}

const FIT_STYLE: Record<Fit, { tone: string; icon: typeof Check }> = {
  good: { tone: "bg-primary-soft text-primary-dark", icon: Check },
  gaps: { tone: "bg-warning-soft text-warning", icon: CircleSlash2 },
  unknown: { tone: "bg-info-soft text-info", icon: HelpCircle },
};

/** The fit in words. Always shown with its evidence, never as a score. */
export function FitBadge({ match, className }: { match: JobMatch; className?: string }) {
  const fit = fitOf(match);
  const { tone, icon: Icon } = FIT_STYLE[fit];
  return (
    <span className={cn("inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold", tone, className)}>
      <Icon className="size-3.5" strokeWidth={2.5} aria-hidden />
      {FIT_LABEL[fit]}
    </span>
  );
}

/** The company's first letter. We hold no logos, and don't borrow them. */
export function CompanyTile({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-lg font-bold text-foreground", className)}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** What the listing says, in one line. Silence about pay or experience is left to the job itself. */
const rowFacts = (job: JobSummary) =>
  [
    job.workMode !== "unknown" && WORK_MODE_LABEL[job.workMode],
    LEVEL_LABEL[job.level],
    job.minYears !== null && (job.minYears ? `${job.minYears}+ years` : "Open to freshers"),
    job.salary,
    job.walkIn ? "Walk-in drive" : job.applyEmail ? "Apply by email" : null,
  ].filter(Boolean);

/** One job in a list. `prepare` adds the shortcut where the job isn't open beside the list. */
export function JobCard({
  job,
  match,
  href = `/jobs/${job.id}`,
  selected = false,
  prepare = false,
}: {
  job: JobSummary;
  match: JobMatch | null;
  href?: string;
  selected?: boolean;
  prepare?: boolean;
}) {
  const reasons = match?.checks.filter(c => c.status === "differs") ?? [];
  const unknown = match?.checks.filter(c => c.status === "unknown") ?? [];
  const summary = match && skillSummary(match);
  const facts = rowFacts(job);
  const fresh = freshnessOf(job.postedAt).label;
  const has = new Set(match?.matched);
  // Skills on the profile first, so the few shown are the useful ones.
  const skills = [...job.skills].sort((a, b) => Number(has.has(b)) - Number(has.has(a)));
  return (
    <div
      className={cn(
        "relative rounded-2xl border bg-card p-4 transition-[background-color,border-color,box-shadow]",
        selected ? "border-primary bg-highlight-wash ring-1 ring-primary" : "border-border hover:border-input hover:shadow-float"
      )}
    >
      <div className="flex items-start gap-3">
        <CompanyTile name={job.company} className={selected ? "bg-card" : undefined} />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-snug">
            {/* The link covers the card; the buttons sit above it. */}
            <Link
              href={href}
              aria-current={selected ? "true" : undefined}
              className="text-foreground no-underline after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {job.title}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {job.company}, {job.location}
          </p>
        </div>
        <div className="relative z-10 -mr-2 -mt-2">
          <SaveJob job={job} />
        </div>
      </div>
      {facts.length > 0 && <p className="mt-3 text-sm">{facts.join(", ")}</p>}
      {skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, 4).map(skill => (
            <Chip key={skill} tone={match ? (has.has(skill) ? "have" : "missing") : "plain"}>{skill}</Chip>
          ))}
          {skills.length > 4 && <span className="self-center text-xs text-muted-foreground">and {skills.length - 4} more</span>}
        </div>
      )}
      {match && (
        <div className="mt-3 border-t border-border-subtle pt-3">
          <FitBadge match={match} />
          <p className="mt-2 text-sm">{summary ?? "The listing names no skills we recognise."}</p>
          {reasons.map(check => (
            <p key={check.label} className="mt-0.5 text-sm text-muted-foreground">
              {check.label}: {check.detail}
            </p>
          ))}
          {!reasons.length && unknown[0] && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {unknown[0].label}: {unknown[0].detail}
            </p>
          )}
        </div>
      )}
      {!!job.cautionFlags?.length && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-warning">
          <AlertTriangle className="size-4 shrink-0" aria-hidden /> Check this employer before applying
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">
          {listedWhen(job)}
          {NOTABLE.includes(fresh) && `. ${fresh}`}
          {isDirectAts(job.source) && ". From the company's own board"}
        </p>
        {prepare && (
          <Button asChild variant="secondary" size="sm" className="relative z-10">
            <Link href={`/apply/new?job=${job.id}`} aria-label={`Prepare an application for ${job.title} at ${job.company}`}>
              Prepare
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

export function MatchChecks({ match }: { match: JobMatch }) {
  const icons = {
    meets: <Check className="h-4 w-4 shrink-0 text-success" aria-label="Meets" />,
    differs: <X className="h-4 w-4 shrink-0 text-warning" aria-label="Differs" />,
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
    <div className="max-w-xl rounded-2xl border border-border bg-highlight-wash p-6 sm:p-8">
      <EmptyArt className="-ml-3 mb-4" />
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      <p className="mt-2 text-muted-foreground">{body}</p>
      <Button asChild className="mt-6 h-11 w-full sm:w-auto">
        <a href={getLoginUrl(location)}>Log in or sign up</a>
      </Button>
    </div>
  );
}
