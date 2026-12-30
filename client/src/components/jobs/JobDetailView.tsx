/** One job: the facts at a glance, the actions, how it fits, and the listing. */
import { useAuth } from "@/_core/hooks/useAuth";
import { Chip, MatchChecks, WORK_MODE_LABEL, listedWhen, skillSummary } from "@/components/jobs/parts";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { isDirectAts, type JobDetail } from "@shared/jobs";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { Bookmark, Building2, CalendarDays, ExternalLink, GraduationCap, IndianRupee, MapPin, Sparkles, Briefcase } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const sourceName = (job: JobDetail) =>
  job.publisher ?? (job.source === "jsearch" ? "Job search" : isDirectAts(job.source) ? "Direct company ATS" : "Company careers page");

const facts = (job: JobDetail) => [
  { icon: MapPin, term: "Work mode", value: WORK_MODE_LABEL[job.workMode] },
  { icon: GraduationCap, term: "Experience", value: job.minYears === null ? "Not stated" : `${job.minYears}+ years` },
  { icon: IndianRupee, term: "Salary", value: job.salary ?? "Not stated" },
  { icon: Briefcase, term: "Type", value: job.employmentType ?? "Not stated" },
  { icon: CalendarDays, term: "Listed", value: listedWhen(job).replace(/^(Posted|Found) /, "") },
  { icon: Building2, term: "Source", value: sourceName(job) },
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

  if (query.isLoading) return <Skeleton className="h-64 rounded-xl" />;
  if (query.isError) return <p className="rounded-xl border border-border p-6 text-center text-sm">{query.error.message}</p>;
  if (!data) return null;
  const { job, match } = data;
  const open = job.status === "open";

  return (
    <article>
      {job.status === "closed" && (
        <p className="mb-4 rounded-lg border border-border bg-muted p-3 text-sm">The employer no longer lists this job.</p>
      )}
      <Heading className="font-display text-2xl leading-tight md:text-3xl">{job.title}</Heading>
      <p className="mt-1 text-muted-foreground">
        {job.company} · {job.location}
      </p>

      {/* Prepare, apply and save stay together, above the facts. */}
      <div className="mt-4 flex flex-wrap gap-2">
        {(open || data.applicationId) && (
          <Button asChild variant="accent" className="h-12 basis-full sm:basis-auto sm:flex-1">
            <Link href={data.applicationId ? `/applications/${data.applicationId}` : `/apply/new?job=${id}`}>
              <Sparkles className="h-4 w-4" />
              {data.applicationId ? "Open my application" : "Prepare and apply"}
            </Link>
          </Button>
        )}
        {open && (
          <Button asChild variant="outline" className="h-12 flex-1">
            <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
              Apply on site <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        )}
        {user ? (
          <Button
            variant="outline"
            className="h-12"
            disabled={save.isPending || unsave.isPending}
            aria-pressed={data.saved}
            onClick={() => (data.saved ? unsave : save).mutate({ id })}
          >
            <Bookmark className={`h-4 w-4 ${data.saved ? "fill-current" : ""}`} />
            {data.saved ? "Saved" : "Save"}
          </Button>
        ) : (
          <Button asChild variant="outline" className="h-12">
            <a href={getLoginUrl(`/jobs/${id}`)}>
              <Bookmark className="h-4 w-4" /> Log in to save
            </a>
          </Button>
        )}
      </div>

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-xl">At a glance</h3>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          {facts(job).map(({ icon: Icon, term, value }) => (
            <div key={term} className="flex items-start gap-2">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{term}</dt>
                <dd className="break-words font-medium">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-xl">How it fits</h3>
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
              <p className="mt-2 text-xs text-muted-foreground">
                Dashed skills aren't on your profile. Add one only if you really have it.
              </p>
            )}
            {explain.data ? (
              <p className="mt-4 whitespace-pre-line rounded-lg bg-muted p-4 text-sm leading-relaxed">
                {explain.data.explanation}
              </p>
            ) : (
              <Button variant="outline" className="mt-4 h-11" disabled={explain.isPending} onClick={() => explain.mutate({ id })}>
                <Sparkles className="h-4 w-4" />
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

      {isDirectAts(job.source) && !job.cautionFlags?.length && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[color:var(--success)]" aria-hidden />
          Sourced directly from {job.company}&apos;s public ATS board.
        </p>
      )}

      {user && (
        <p className="mt-4 flex flex-wrap gap-x-5">
          <Link href={`/gaps?job=${id}`} className="inline-flex h-11 items-center text-sm underline">
            Skills to build for this job
          </Link>
          <Link href="/interview" className="inline-flex h-11 items-center text-sm underline">
            Practise the interview
          </Link>
        </p>
      )}

      <section className="mt-6 border-t border-border pt-5">
        <h3 className="font-display text-xl">About the job</h3>
        <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed">
          {job.description || "The listing has no description. Open the employer's page for details."}
        </p>
      </section>
    </article>
  );
}
