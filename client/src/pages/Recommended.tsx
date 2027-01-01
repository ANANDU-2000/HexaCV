/**
 * Find Jobs, "For you": what matched, what was left out and why, and what has
 * been done. The same rules Auto Apply uses, so the numbers on Home add up.
 */
import { useAuth } from "@/_core/hooks/useAuth";
import ItemActions from "@/components/automation/ItemActions";
import Page, { hint } from "@/components/career/Page";
import JobDeck from "@/components/home/JobDeck";
import JobTabs from "@/components/jobs/JobTabs";
import { companyDomain } from "@shared/brand";
import { Chip, CompanyTile } from "@/components/jobs/parts";
import { cn } from "@/lib/utils";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Section } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { EmptyArt } from "@/shared/ui/Illustrations";
import { Skeleton } from "@/shared/ui/skeleton";
import { LEFT_LABEL, QUEUE_LABEL, type LeftReason } from "@shared/automation";
import { Check } from "lucide-react";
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
    <Page title="Find Jobs" tabs={<JobTabs active="for-you" />}>
      <nav aria-label="Sorted jobs" className={cn("flex gap-2", view === "matched" && "max-md:hidden")}>
        {VIEWS.map(v => (
          <Link
            key={v.id}
            href={`/recommended?view=${v.id}`}
            replace
            aria-current={v.id === view ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-full border px-4 text-sm no-underline",
              v.id === view ? "border-primary bg-accent-soft font-medium text-primary-dark" : "border-input bg-card text-foreground hover:bg-muted"
            )}
          >
            {v.label}
            {count ? ` ${count[v.id]}` : ""}
          </Link>
        ))}
      </nav>
      {query.isLoading && <Skeleton className="mt-6 h-48" />}
      {query.isError && (
        <div role="alert" className="mt-6">
          <p>{query.error.message}</p>
          <Button variant="outline" className="mt-3 h-11" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {data && view === "matched" && (
        <div className="md:mt-4 md:grid md:grid-cols-[22rem_minmax(0,1fr)] md:gap-6">
          <JobDeck className="h-[max(28rem,calc(100dvh-17rem))] max-h-[40rem] max-md:[@media(max-height:700px)]:h-[max(23rem,calc(100dvh-15rem))] md:sticky md:top-6 md:h-[min(36rem,calc(100dvh-14.25rem))]" />
          <div className="max-md:hidden"><Matched jobs={data.matched} /></div>
        </div>
      )}
      {data && view === "left" && <LeftOutJobs jobs={data.leftOut} />}
      {data && view === "done" && <Done items={data.items} />}
    </Page>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-6 border-t border-border py-8">
      <EmptyArt className="-ml-3 mb-3" />
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1 text-muted-foreground">{body}</p>
      <Button asChild variant="outline" className="mt-5 h-11">
        <Link href="/profile">Check your profile</Link>
      </Button>
    </div>
  );
}

function Matched({ jobs }: { jobs: Jobs["matched"] }) {
  if (!jobs.length) return <Empty title="Nothing matches right now" body="Check the roles and places on your profile, or look at what was left out." />;
  return (
    <ul className="mt-6 space-y-3">
      {jobs.map(job => (
        <li key={job.jobId ?? job.postId} className="grid gap-x-8 gap-y-3 rounded-2xl border border-border bg-card p-4 hover:border-input xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_9rem]">
          <div className="flex min-w-0 gap-3">
            <CompanyTile name={job.company} domain={companyDomain({ company: job.company, email: job.to, url: job.applyUrl })} />
            <div className="min-w-0">
            <h2 className="text-base font-semibold">
              <Link href={linkTo(job)} className="inline-flex min-h-11 items-center text-foreground no-underline hover:underline lg:min-h-0">
                {job.title}
              </Link>
            </h2>
            <p className={hint}>{job.company}</p>
            </div>
          </div>
          <ul className="space-y-1 text-sm">
            {job.reasons.slice(0, 3).map(reason => (
              <li key={reason} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {reason}
              </li>
            ))}
          </ul>
          <div className="lg:text-right">
            <Chip tone={job.to && !job.confirm ? "have" : "plain"}>
              {!job.to ? "Apply on their site" : job.confirm ? "Needs your yes" : "Takes email"}
            </Chip>
          </div>
        </li>
      ))}
    </ul>
  );
}

function LeftOutJobs({ jobs }: { jobs: Jobs["leftOut"] }) {
  if (!jobs.length) return <Empty title="Nothing was left out" body="Every current listing in your line of work fits your profile." />;
  const reasons = Array.from(new Set(jobs.map(job => job.reason))) as LeftReason[];
  return (
    <div className="mt-6">
      {reasons.map(reason => {
        const group = jobs.filter(job => job.reason === reason);
        return (
          <Section key={reason} title={LEFT_LABEL[reason]} note={`${group.length} ${group.length === 1 ? "job" : "jobs"}`}>
            <ul className="divide-y divide-border">
              {group.map(job => (
                <li key={job.jobId ?? job.postId}>
                  <Link href={linkTo(job)} className="flex min-h-11 flex-wrap items-center gap-x-3 py-2.5 text-sm text-foreground no-underline hover:underline">
                    <span className="font-medium">{job.title}</span>
                    <span className="text-muted-foreground">{job.company}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
    </div>
  );
}

function Done({ items }: { items: Jobs["items"] }) {
  if (!items.length) {
    return (
      <div className="mt-6 border-t border-border py-8">
        <h2 className="type-title">Nothing yet</h2>
        <p className="mt-1 text-muted-foreground">Applications that are queued or sent show here.</p>
      </div>
    );
  }
  return (
    <ul className="mt-6 divide-y divide-border border-y border-border">
      {items.map(item => (
        <li key={item.id} className="py-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link href={`/applications/${item.applicationId}`} className="min-w-0 text-foreground no-underline hover:underline">
              <span className="block font-medium">{item.title}</span>
              <span className={hint}>
                {item.company}
                {item.test ? " (test, to you)" : ""}
              </span>
            </Link>
            <Chip tone={item.bouncedAt || item.status === "cancelled" ? "missing" : item.status === "sent" ? "have" : "plain"}>
              {item.bouncedAt ? "Bounced" : QUEUE_LABEL[item.status]}
            </Chip>
          </div>
          <div className="mt-2">
            <ItemActions item={item} />
          </div>
        </li>
      ))}
    </ul>
  );
}
