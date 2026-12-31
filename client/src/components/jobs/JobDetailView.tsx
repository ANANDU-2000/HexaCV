/** One job: the facts at a glance, the actions, how it fits, and the listing. */
import { useAuth } from "@/_core/hooks/useAuth";
import { jobDomain } from "@shared/brand";
import { Chip, CompanyTile, FitBadge, MatchChecks, WORK_MODE_LABEL, listedWhen, skillSummary } from "@/components/jobs/parts";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { isDirectAts, type JobDetail } from "@shared/jobs";
import { AlertTriangle, Bookmark, ExternalLink, ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const sourceName = (job: JobDetail) =>
  job.publisher ?? (job.source === "jsearch" ? "Job search" : isDirectAts(job.source) ? "Direct company ATS" : "Company careers page");

const facts = (job: JobDetail): Array<[string, string]> => [
  ["Place", job.location],
  ["Work mode", WORK_MODE_LABEL[job.workMode]],
  ["Experience", job.minYears === null ? "Not stated" : `${job.minYears}+ years`],
  ["Pay", job.salary ?? "Not stated"],
  ["Type", job.employmentType ?? "Not stated"],
  ["Listed", listedWhen(job).replace(/^(Posted|Found) /, "")],
  ["Source", sourceName(job)],
];

/**
 * `heading` is h2 beside the list and h1 on its own page. Give this a `key` of
 * the job id so an AI explanation never carries over to another job.
 */
export default function JobDetailView({ id, heading: Heading }: { id: string; heading: "h1" | "h2" }) {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const query = trpc.jobs.get.useQuery({ id }, { retry: false });
  const refresh = () => Promise.all([utils.jobs.get.invalidate({ id }), utils.jobs.saved.invalidate()]);
  const onError = (error: { message: string }) => toast.error(error.message);
  const save = trpc.jobs.save.useMutation({ onSuccess: refresh, onError });
  const unsave = trpc.jobs.unsave.useMutation({ onSuccess: refresh, onError });
  const explain = trpc.jobs.explain.useMutation({ onError });

  const data = query.data;
  const pageTitle = Heading === "h1" && data ? `${data.job.title} at ${data.job.company} | HexaCV` : null;
  useEffect(() => {
    if (pageTitle) document.title = pageTitle;
  }, [pageTitle]);

  if (query.isLoading)
    return (
      <div className="space-y-3" role="status" aria-label="Loading the job">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-11 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  if (query.isError)
    return (
      <div role="alert">
        <p>{query.error.message}</p>
        <Button variant="outline" className="mt-3 h-11" onClick={() => query.refetch()}>
          Try again
        </Button>
      </div>
    );
  if (!data) return null;
  const { job, match } = data;
  const open = job.status === "open";
  const Sub = Heading === "h1" ? "h2" : "h3";
  const part = "mt-8 border-t border-border pt-6";

  return (
    <article>
      {job.status === "closed" && (
        <p className="mb-4 rounded-lg bg-warning-soft p-3 text-sm font-medium text-warning">The employer no longer lists this job.</p>
      )}
      <div className="flex items-start gap-3.5">
        <CompanyTile name={job.company} domain={jobDomain(job)} className="size-12" />
        <div className="min-w-0">
          <Heading className="break-words text-2xl font-bold leading-tight tracking-tight">{job.title}</Heading>
          <p className="mt-1 text-muted-foreground">
            {job.company}, {job.location}. {listedWhen(job)}
          </p>
        </div>
      </div>

      {/* Prepare, apply and save stay together, above the facts. */}
      <div className="mt-5 flex flex-wrap gap-2">
        {(open || data.applicationId) && (
          <Button asChild variant="accent" className={`h-11 basis-full sm:basis-auto ${Heading === "h1" ? "max-md:hidden" : ""}`}>
            <Link href={data.applicationId ? `/applications/${data.applicationId}` : `/apply/new?job=${id}`}>
              {data.applicationId ? "Open my application" : "Prepare and apply"}
            </Link>
          </Button>
        )}
        {open && (
          <Button asChild variant="outline" className="h-11 flex-1 sm:flex-none">
            <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
              Apply on site <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        )}
        {user ? (
          <Button
            variant="outline"
            className="h-11"
            disabled={save.isPending || unsave.isPending}
            aria-pressed={data.saved}
            onClick={() => (data.saved ? unsave : save).mutate({ id })}
          >
            <Bookmark className={`h-4 w-4 ${data.saved ? "hx-pop fill-current" : ""}`} />
            {data.saved ? "Saved" : "Save"}
          </Button>
        ) : (
          <Button asChild variant="outline" className="h-11">
            <a href={getLoginUrl(`/jobs/${id}`)}>
              <Bookmark className="h-4 w-4" /> Log in to save
            </a>
          </Button>
        )}
      </div>

      {!!job.cautionFlags?.length && (
        <aside
          aria-label="Verify this listing"
          className="mt-4 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-foreground"
        >
          <p className="flex items-center gap-2 font-semibold text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            Verify this employer before applying
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
            {job.cautionFlags.map(flag => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </aside>
      )}

      <section className="mt-6 rounded-2xl bg-highlight-wash p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Sub className="type-title">Why it fits, or doesn't</Sub>
          {match && <FitBadge match={match} />}
        </div>
        {match ? (
          <>
            <div className="mt-3">
              <MatchChecks match={match} />
            </div>
            <p className="mt-4 text-sm font-medium">
              {skillSummary(match) ?? "We couldn't pick out named skills in this listing."}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {match.matched.map(skill => (
                <Chip key={skill} tone="have">{skill}</Chip>
              ))}
              {match.missing.map(skill => (
                <Chip key={skill} tone="missing">{skill}</Chip>
              ))}
            </div>
            {match.missing.length > 0 && (
              <p className="mt-2 text-[13px] text-muted-foreground">
                Dashed skills aren't on your profile. Add one only if you really have it.
              </p>
            )}
            {explain.data ? (
              <p className="mt-4 whitespace-pre-line rounded-xl border border-border bg-card p-4 text-sm leading-relaxed">
                {explain.data.explanation}
              </p>
            ) : (
              <Button variant="outline" className="mt-4 h-11" loading={explain.isPending} onClick={() => explain.mutate({ id })}>
                {explain.isPending ? "Reading the listing…" : "Explain with AI"}
              </Button>
            )}
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {user ? "Add your skills, cities and experience to compare." : "Log in and add your skills to compare."}
            </p>
            <Button asChild variant="outline" className="mt-3 h-11">
              {user ? <Link href="/profile">Fill in career profile</Link> : <a href={getLoginUrl(`/jobs/${id}`)}>Log in</a>}
            </Button>
            {job.skills.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {job.skills.map(skill => (
                  <Chip key={skill}>{skill}</Chip>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {isDirectAts(job.source) && !job.cautionFlags?.length && (
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[color:var(--success)]" aria-hidden />
          Sourced directly from {job.company}&apos;s public ATS board.
        </p>
      )}

      {user && (
        <p className="mt-4 flex flex-wrap gap-x-6">
          <Link href={`/gaps?job=${id}`} className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">
            Skills to build for this job
          </Link>
          <Link href="/interview" className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">
            Practise the interview
          </Link>
        </p>
      )}

      <section className={part}>
        <Sub className="type-title">At a glance</Sub>
        <dl className="mt-3 grid text-[15px]">
          {facts(job).map(([term, value]) => (
            <div key={term} className="flex gap-3 border-b border-border-subtle py-2.5">
              <dt className="w-28 shrink-0 text-muted-foreground">{term}</dt>
              <dd className="min-w-0 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={part}>
        <Sub className="type-title">About the job</Sub>
        <p className="mt-3 max-w-[70ch] whitespace-pre-line break-words text-base leading-relaxed">
          {job.description || "The listing has no description. Open the employer's page for details."}
        </p>
      </section>

      {/* On a phone the page is long, so the main action stays within reach above the menu. */}
      {Heading === "h1" && (open || data.applicationId) && (
        <>
          <div className="h-20 md:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-16 z-40 border-t border-border bg-card p-3 md:hidden">
            <Button asChild className="h-12 w-full text-base">
              <Link href={data.applicationId ? `/applications/${data.applicationId}` : `/apply/new?job=${id}`}>
                {data.applicationId ? "Open my application" : "Prepare and apply"}
              </Link>
            </Button>
          </div>
        </>
      )}
    </article>
  );
}
