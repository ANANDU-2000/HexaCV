import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt, ago, selectClass } from "@/components/jobs/parts";
import JobTabs from "@/components/jobs/JobTabs";
import { filterSaved, SAVED_SORTS, sortSaved, type SavedSort, type SavedState } from "@/lib/lists";
import { trpc } from "@/lib/trpc";
import { PageHead } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { FindArt } from "@/shared/ui/Illustrations";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { ExternalLink, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

export default function SavedJobs() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const saved = trpc.jobs.saved.useQuery(undefined, { enabled: !!user });
  const remove = trpc.jobs.unsave.useMutation({
    onSuccess: () => utils.jobs.saved.invalidate(),
    onError: error => toast.error(error.message),
  });

  const [search, setSearch] = useState("");
  const [state, setState] = useState<SavedState>("all");
  const [sort, setSort] = useState<SavedSort>("newest");
  const all = saved.data ?? [];
  const shown = sortSaved(filterSaved(all, search, state), sort);

  return (
    <DashboardLayout>
      <PageHead title="Find Jobs" intro="Jobs you kept to come back to." />
      <JobTabs active="saved" />
      <div className="mt-6">
        {!user && <SignInPrompt title="Keep the jobs you like" body="Log in to save jobs and come back to them." />}
        {saved.isLoading && user && <Skeleton className="h-40" />}
        {saved.isError && (
          <div role="alert">
            <p>{saved.error.message}</p>
            <Button variant="outline" className="mt-3 h-11" onClick={() => saved.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {saved.data?.length === 0 && (
          <div className="border-t border-border py-8">
            <FindArt className="-ml-2 mb-3" />
            <h2 className="text-xl font-bold tracking-tight">Nothing saved yet</h2>
            <p className="mt-1 text-muted-foreground">Use the bookmark on a job to keep it here.</p>
            <Button asChild className="mt-5 h-11">
              <Link href="/jobs">Browse jobs</Link>
            </Button>
          </div>
        )}
        {all.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                className="pl-9"
                aria-label="Search saved jobs"
                placeholder="Role, company or place"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <select aria-label="Show" className={`${selectClass} flex-1 sm:flex-none`} value={state} onChange={e => setState(e.target.value as SavedState)}>
              <option value="all">All saved</option>
              <option value="open">Still listed</option>
              <option value="closed">No longer listed</option>
            </select>
            <select aria-label="Sort by" className={`${selectClass} flex-1 sm:flex-none`} value={sort} onChange={e => setSort(e.target.value as SavedSort)}>
              {SAVED_SORTS.map(({ id, label }) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
            <p role="status" className="sr-only">{shown.length} of {all.length} saved jobs shown</p>
          </div>
        )}
        {all.length > 0 && !shown.length && (
          <div className="border-t border-border py-8">
            <p>No saved job matches that.</p>
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => {
                setSearch("");
                setState("all");
              }}
            >
              Show all saved jobs
            </Button>
          </div>
        )}
        {shown.length > 0 && (
          <ul className="space-y-3">
            {shown.map(job => (
              <li key={job.jobId} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold">
                    <Link href={`/jobs/${job.jobId}`} className="inline-flex min-h-11 items-center text-foreground no-underline hover:underline md:min-h-0">
                      {job.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {job.company}, {job.location}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Saved {ago(job.savedAt)}
                    {!job.open && <span className="font-medium text-warning">. No longer listed</span>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {job.open && (
                    <>
                      <Button asChild variant="outline" className="h-11 flex-1 md:flex-none">
                        <Link href={`/apply/new?job=${job.jobId}`}>Prepare</Link>
                      </Button>
                      <Button asChild variant="ghost" className="h-11">
                        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                          Company site <ExternalLink className="size-4" aria-hidden />
                        </a>
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 text-muted-foreground"
                    aria-label={`Remove ${job.title} at ${job.company}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate({ id: job.jobId })}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardLayout>
  );
}
