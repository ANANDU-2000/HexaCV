/** The tracker: every application and where it stands. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Chip, SignInPrompt, ToggleChip, ago } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { APPLICATION_STATUSES, STATUS_LABEL, type ApplicationStatus, type ApplicationSummary } from "@shared/applications";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

/** Today as yyyy-mm-dd in the person's own time zone. */
const today = () => new Date().toLocaleDateString("en-CA");

const followUpDue = (a: ApplicationSummary) =>
  !!a.followUpDate && a.followUpDate <= today() && (a.status === "applied" || a.status === "interview");

export default function Applications() {
  const { user } = useAuth();
  const query = trpc.applications.list.useQuery(undefined, { enabled: !!user });
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  useEffect(() => {
    document.title = "Applications | HexaCV";
  }, []);

  const all = query.data ?? [];
  const shown = filter === "all" ? all : all.filter(a => a.status === filter);
  const count = (status: ApplicationStatus) => all.filter(a => a.status === status).length;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl">Applications</h1>
          {user && (
            <Button asChild variant="outline" className="h-11">
              <Link href="/apply/new">
                <Plus className="mr-2 h-4 w-4" /> Add a job from elsewhere
              </Link>
            </Button>
          )}
        </div>

        <div className="mt-5 space-y-3">
          {!user && <SignInPrompt title="Keep track of what you sent" body="Log in to prepare and track applications." />}
          {query.isLoading && user && <Skeleton className="h-28 rounded-xl" />}
          {query.isError && <p className="text-sm">{query.error.message}</p>}

          {all.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
              <ToggleChip pressed={filter === "all"} onClick={() => setFilter("all")}>
                All {all.length}
              </ToggleChip>
              {APPLICATION_STATUSES.filter(s => count(s) > 0 || s === filter).map(status => (
                <ToggleChip key={status} pressed={filter === status} onClick={() => setFilter(status)}>
                  {STATUS_LABEL[status]} {count(status)}
                </ToggleChip>
              ))}
            </div>
          )}

          {query.data?.length === 0 && (
            <div className="rounded-xl border border-border p-6 text-center">
              <p className="font-display text-lg">No applications yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Open a job and choose “Prepare my application”.
              </p>
              <Button asChild className="mt-4 h-11">
                <Link href="/jobs">Browse jobs</Link>
              </Button>
            </div>
          )}

          {shown.map(app => (
            <Link
              key={app.id}
              href={`/applications/${app.id}`}
              className="block rounded-xl border border-border bg-card p-4 text-foreground no-underline hover:border-primary/40"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg">{app.title}</p>
                  <p className="text-sm text-muted-foreground">{app.company}</p>
                </div>
                <Chip tone={app.status === "draft" ? "missing" : "have"}>{STATUS_LABEL[app.status]}</Chip>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {app.appliedAt ? `Applied ${ago(app.appliedAt)}` : `Updated ${ago(app.updatedAt)}`}
                {followUpDue(app) && <span className="ml-2 font-semibold text-foreground">Follow-up due</span>}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
