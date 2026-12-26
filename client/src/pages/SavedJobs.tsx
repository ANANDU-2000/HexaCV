import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt, ago } from "@/components/jobs/parts";
import JobTabs from "@/components/jobs/JobTabs";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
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
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-3xl">Find Jobs</h1>
        <JobTabs active="saved" />
        <div className="mt-5 space-y-3">
          {!user && <SignInPrompt title="Keep the jobs you like" body="Log in to save jobs and come back to them." />}
          {saved.isLoading && user && <Skeleton className="h-28 rounded-xl" />}
          {saved.isError && <p className="text-sm">{saved.error.message}</p>}
          {saved.data?.length === 0 && (
            <div className="rounded-xl border border-border p-6 text-center">
              <p className="font-display text-lg">Nothing saved yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Tap Save on a job to keep it here.</p>
              <Button asChild className="mt-4 h-11">
                <Link href="/jobs">Browse jobs</Link>
              </Button>
            </div>
          )}
          {!!saved.data?.length && (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {saved.data.map(job => (
                <li key={job.jobId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <Link href={`/jobs/${job.jobId}`} className="font-medium text-foreground no-underline hover:underline">
                      {job.title}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {job.company} · {job.location}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Saved {ago(job.savedAt)}
                      {!job.open && " · No longer listed"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {job.open && (
                      <Button asChild className="h-11 flex-1">
                        <Link href={`/apply/new?job=${job.jobId}`}>Prepare</Link>
                      </Button>
                    )}
                    {job.open && (
                      <Button asChild variant="outline" className="h-11 flex-1">
                        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                          Apply
                        </a>
                      </Button>
                    )}
                    <Button variant="ghost" className="h-11 text-muted-foreground" disabled={remove.isPending} onClick={() => remove.mutate({ id: job.jobId })}>
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
