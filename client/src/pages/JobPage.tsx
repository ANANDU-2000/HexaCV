/** One job: the facts, how it fits, and the employer's apply page. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Chip, MatchChecks, WORK_MODE_LABEL, listedWhen, skillSummary } from "@/components/jobs/parts";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import type { JobDetail } from "@shared/jobs";
import { ArrowLeft, Bookmark, ExternalLink, Sparkles } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Link, useParams } from "wouter";

const sourceName = (job: JobDetail) =>
  job.source === "jsearch" ? (job.publisher ?? "Job search") : "Company careers page";

export default function JobPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const query = trpc.jobs.get.useQuery({ id }, { retry: false });
  const refresh = () => Promise.all([utils.jobs.get.invalidate({ id }), utils.jobs.saved.invalidate()]);
  const onError = (error: { message: string }) => toast.error(error.message);
  const save = trpc.jobs.save.useMutation({ onSuccess: refresh, onError });
  const unsave = trpc.jobs.unsave.useMutation({ onSuccess: refresh, onError });
  const explain = trpc.jobs.explain.useMutation({ onError });

  const data = query.data;
  useEffect(() => {
    if (data) document.title = `${data.job.title} at ${data.job.company} | HexaCV`;
  }, [data]);
  // An explanation belongs to one job.
  useEffect(() => explain.reset(), [id]);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl">
        <Link href="/jobs" className="inline-flex h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All jobs
        </Link>

        {query.isLoading && <Skeleton className="h-64 rounded-xl" />}
        {query.isError && <p className="rounded-xl border border-border p-6 text-center text-sm">{query.error.message}</p>}

        {data && (
          <article>
            {data.job.status === "closed" && (
              <p className="mb-4 rounded-lg border border-border bg-muted p-3 text-sm">
                The employer no longer lists this job.
              </p>
            )}
            <h1 className="font-display text-3xl leading-tight">{data.job.title}</h1>
            <p className="mt-1 text-muted-foreground">
              {data.job.company} · {data.job.location}
            </p>

            <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-3">
              {[
                ["Work mode", WORK_MODE_LABEL[data.job.workMode]],
                ["Experience", data.job.minYears === null ? "Not stated" : `${data.job.minYears}+ years`],
                ["Salary", data.job.salary ?? "Not stated"],
                ["Type", data.job.employmentType ?? "Not stated"],
                ["Listed", listedWhen(data.job).replace(/^(Posted|Found) /, "")],
                ["Source", sourceName(data.job)],
              ].map(([term, value]) => (
                <div key={term}>
                  <dt className="text-xs text-muted-foreground">{term}</dt>
                  <dd className="mt-0.5 font-medium">{value}</dd>
                </div>
              ))}
            </dl>

            {(data.job.status === "open" || data.applicationId) && (
              <Button asChild className="mt-4 h-12 w-full">
                <Link href={data.applicationId ? `/applications/${data.applicationId}` : `/apply/new?job=${id}`}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  {data.applicationId ? "Open my application" : "Prepare my application"}
                </Link>
              </Button>
            )}

            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              {data.job.status === "open" && (
                <Button asChild variant="outline" className="h-12 flex-1">
                  <a href={data.job.applyUrl} target="_blank" rel="noopener noreferrer">
                    Apply on the employer's site <ExternalLink className="ml-2 h-4 w-4" />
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
                  <Bookmark className={`mr-2 h-4 w-4 ${data.saved ? "fill-current" : ""}`} />
                  {data.saved ? "Saved" : "Save"}
                </Button>
              ) : (
                <Button asChild variant="outline" className="h-12">
                  <a href={getLoginUrl(`/jobs/${id}`)}>
                    <Bookmark className="mr-2 h-4 w-4" /> Log in to save
                  </a>
                </Button>
              )}
            </div>

            <section className="mt-6 rounded-xl border border-border bg-card p-4">
              <h2 className="font-display text-xl">How it fits</h2>
              {data.match ? (
                <>
                  <div className="mt-3">
                    <MatchChecks match={data.match} />
                  </div>
                  <p className="mt-4 text-sm font-medium">
                    {skillSummary(data.match) ?? "We couldn't pick out named skills in this listing."}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {data.match.matched.map(skill => (
                      <Chip key={skill} tone="have">{skill}</Chip>
                    ))}
                    {data.match.missing.map(skill => (
                      <Chip key={skill} tone="missing">{skill}</Chip>
                    ))}
                  </div>
                  {data.match.missing.length > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Dashed skills aren't on your profile. Add one only if you really have it.
                    </p>
                  )}
                  {explain.data ? (
                    <p className="mt-4 whitespace-pre-line border-t border-border pt-4 text-sm leading-relaxed">
                      {explain.data.explanation}
                    </p>
                  ) : (
                    <Button variant="outline" className="mt-4 h-11" disabled={explain.isPending} onClick={() => explain.mutate({ id })}>
                      <Sparkles className="mr-2 h-4 w-4" />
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
                  {data.job.skills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {data.job.skills.map(skill => (
                        <Chip key={skill}>{skill}</Chip>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>

            <section className="mt-6">
              <h2 className="font-display text-xl">About the job</h2>
              <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed">
                {data.job.description || "The listing has no description. Open the employer's page for details."}
              </p>
            </section>
          </article>
        )}
      </div>
    </DashboardLayout>
  );
}
