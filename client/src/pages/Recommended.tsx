/**
 * Find Jobs, "For you": what matched, what was left out and why, and what has
 * been done. The same rules Auto Apply uses, so the numbers on Home add up.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import ItemActions from "@/components/automation/ItemActions";
import Page, { hint, panel } from "@/components/career/Page";
import JobTabs from "@/components/jobs/JobTabs";
import { Chip } from "@/components/jobs/parts";
import { cn } from "@/lib/utils";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { LEFT_LABEL, QUEUE_LABEL, type LeftReason } from "@shared/automation";
import { Link, useSearch } from "wouter";

type Jobs = RouterOutputs["automation"]["jobs"];

const VIEWS = [
  { id: "matched", label: "Matched" },
  { id: "left", label: "Left out" },
  { id: "done", label: "Done" },
] as const;

const linkTo = (job: { jobId: string | null; postId: string | null }) => (job.jobId ? `/jobs/${job.jobId}` : `/apply/new?post=${job.postId}`);

export default function Recommended() {
  const { user } = useAuth();
  const query = trpc.automation.jobs.useQuery(undefined, { enabled: !!user });
  const requested = new URLSearchParams(useSearch()).get("view");
  const view = VIEWS.find(v => v.id === requested)?.id ?? "matched";
  const data = query.data;
  const count = data && { matched: data.matched.length, left: data.leftOut.length, done: data.items.length };

  return (
    <Page title="Find Jobs" tabs={<JobTabs active="for-you" />} intro="Current listings in your line of work, sorted by your profile. No score, and no guess about who gets hired.">
      <nav aria-label="Sorted jobs" className="flex gap-2">
        {VIEWS.map(v => (
          <Link
            key={v.id}
            href={`/recommended?view=${v.id}`}
            replace
            aria-current={v.id === view ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-1 items-center justify-center rounded-full border text-sm font-medium no-underline",
              v.id === view ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground"
            )}
          >
            {v.label}
            {count ? ` (${count[v.id]})` : ""}
          </Link>
        ))}
      </nav>
      {query.isLoading && <Skeleton className="h-48 rounded-xl" />}
      {query.isError && <p className="text-sm">{query.error.message}</p>}
      {data && view === "matched" && <Matched jobs={data.matched} />}
      {data && view === "left" && <LeftOutJobs jobs={data.leftOut} />}
      {data && view === "done" && <Done items={data.items} />}
    </Page>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className={`${panel} text-center`}>
      <p className="font-display text-lg">{title}</p>
      <p className={`mt-1 ${hint}`}>{body}</p>
      <Button asChild className="mt-4 h-11">
        <Link href="/profile">Check your profile</Link>
      </Button>
    </div>
  );
}

function Matched({ jobs }: { jobs: Jobs["matched"] }) {
  if (!jobs.length) return <Empty title="Nothing matches right now" body="Check the roles and places on your profile, or look at what was left out." />;
  return (
    <>
      {jobs.map(job => (
        <article key={job.jobId ?? job.postId} className={panel}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="min-w-0 font-display text-lg">
              <Link href={linkTo(job)} className="text-foreground no-underline hover:underline">
                {job.title}
              </Link>
            </h2>
            <Chip tone={job.to && !job.confirm ? "have" : "plain"}>
              {!job.to ? "Apply on their site" : job.confirm ? "Needs your yes" : "Takes email"}
            </Chip>
          </div>
          <p className={hint}>{job.company}</p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {job.reasons.slice(0, 3).map(reason => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </article>
      ))}
    </>
  );
}

function LeftOutJobs({ jobs }: { jobs: Jobs["leftOut"] }) {
  if (!jobs.length) return <Empty title="Nothing was left out" body="Every current listing in your line of work fits your profile." />;
  const reasons = Array.from(new Set(jobs.map(job => job.reason))) as LeftReason[];
  return (
    <>
      {reasons.map(reason => {
        const group = jobs.filter(job => job.reason === reason);
        return (
          <section key={reason} className={panel}>
            <h2 className="font-display text-lg">
              {LEFT_LABEL[reason]} ({group.length})
            </h2>
            <ul className="mt-1 divide-y divide-border">
              {group.map(job => (
                <li key={job.jobId ?? job.postId}>
                  <Link href={linkTo(job)} className="flex min-h-11 flex-col justify-center py-2 text-foreground no-underline hover:underline">
                    <span className="text-sm font-medium">{job.title}</span>
                    <span className="text-xs text-muted-foreground">{job.company}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Done({ items }: { items: Jobs["items"] }) {
  if (!items.length) {
    return (
      <div className={`${panel} text-center`}>
        <p className="font-display text-lg">Nothing yet</p>
        <p className={`mt-1 ${hint}`}>Applications that are queued or sent show here.</p>
      </div>
    );
  }
  return (
    <ul className={`${panel} divide-y divide-border py-1`}>
      {items.map(item => (
        <li key={item.id} className="py-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link href={`/applications/${item.applicationId}`} className="min-w-0 text-foreground no-underline hover:underline">
              <span className="block font-medium">{item.title}</span>
              <span className={hint}>
                {item.company}
                {item.test ? " · test, to you" : ""}
              </span>
            </Link>
            <Chip tone={item.bouncedAt || item.status === "cancelled" ? "missing" : item.status === "sent" ? "have" : "plain"}>
              {item.bouncedAt ? "Bounced" : QUEUE_LABEL[item.status]}
            </Chip>
          </div>
          <div className="mt-1">
            <ItemActions item={item} />
          </div>
        </li>
      ))}
    </ul>
  );
}
