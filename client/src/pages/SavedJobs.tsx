import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt, ago } from "@/components/jobs/parts";
import JobTabs from "@/components/jobs/JobTabs";
import { trpc } from "@/lib/trpc";
import { PageHead } from "@/shared/layout/AppPage";
import { Button } from "@/shared/ui/button";
import { FindArt } from "@/shared/ui/Illustrations";
import { Skeleton } from "@/shared/ui/skeleton";
import { ExternalLink, Trash2 } from "lucide-react";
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

  return (
    <DashboardLayout>
      <PageHead title="Find Jobs" intro="Jobs you kept, newest first." />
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
        {!!saved.data?.length && (
          <ul className="space-y-3">
            {saved.data.map(job => (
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
