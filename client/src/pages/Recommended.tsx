/** Listed jobs that share the person's skills or target roles, with the reasons. */
import Page, { hint, panel } from "@/components/career/Page";
import { Chip, MatchChecks, listedWhen } from "@/components/jobs/parts";
import JobTabs from "@/components/jobs/JobTabs";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { useAuth } from "@/_core/hooks/useAuth";
import { Link } from "wouter";

export default function Recommended() {
  const { user } = useAuth();
  const query = trpc.career.recommendations.useQuery(undefined, { enabled: !!user });
  const data = query.data;
  return (
    <Page title="Find Jobs" tabs={<JobTabs active="for-you" />} intro="Real listings that share your skills or target roles. No score, and no guess about who gets hired.">
      {query.isLoading && <Skeleton className="h-48 rounded-xl" />}
      {query.isError && <p className="text-sm">{query.error.message}</p>}
      {data?.basis === "resume" && <p className={hint}>Based on skills in your latest resume. Save a career profile to control this.</p>}
      {data && !data.items.length && (
        <div className={`${panel} text-center`}>
          <p className="font-display text-lg">{data.basis === "none" ? "Tell us what you can do" : "Nothing matches yet"}</p>
          <p className={`mt-1 ${hint}`}>Add your skills and target roles, or upload a resume.</p>
          <Button asChild className="mt-4 h-11">
            <Link href="/profile">Open career profile</Link>
          </Button>
        </div>
      )}
      {data?.items.map(({ job, match, reasons }) => (
        <article key={job.id} className={panel}>
          <h2 className="font-display text-lg">
            <Link href={`/jobs/${job.id}`} className="text-foreground no-underline hover:underline">
              {job.title}
            </Link>
          </h2>
          <p className={hint}>
            {job.company} · {job.location} · {listedWhen(job)}
            {job.publisher ? ` · via ${job.publisher}` : " · employer's careers page"}
          </p>
          <ul className="mt-3 list-disc pl-5 text-sm">
            {reasons.map(reason => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {!!match.missing.length && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={hint}>Not on your profile:</span>
              {match.missing.map(skill => (
                <Chip key={skill} tone="missing">{skill}</Chip>
              ))}
            </div>
          )}
          <div className="mt-3">
            <MatchChecks match={match} />
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button asChild className="h-11">
              <Link href={`/apply/new?job=${job.id}`}>Prepare</Link>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">Apply on site</a>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <Link href={`/gaps?job=${job.id}`}>See skill gap</Link>
            </Button>
          </div>
        </article>
      ))}
    </Page>
  );
}
