/** The tracker: every application and where it stands. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Chip, SignInPrompt, ago } from "@/components/jobs/parts";
import { followUpDue, localToday } from "@/lib/today";
import { applicationStats } from "@shared/applicationStats";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { APPLICATION_STATUSES, STATUS_LABEL, type ApplicationStatus, type ApplicationSummary } from "@shared/applications";
import { Plus } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useSearch } from "wouter";

/** Says how an application went out, so an emailed one reads differently from one applied on a website. */
function deliveryLine({ delivery }: ApplicationSummary): string | null {
  if (!delivery || delivery.status === "cancelled") return null;
  if (delivery.status === "scheduled") return delivery.test ? "Test email waiting" : "Email waiting to be sent";
  if (delivery.status === "sent") return delivery.test ? `Test email sent to you ${ago(delivery.at)}` : `Email sent ${ago(delivery.at)}`;
  return "Email needs your attention";
}

export default function Applications() {
  const { user } = useAuth();
  const query = trpc.applications.list.useQuery(undefined, { enabled: !!user });
  // The chosen stage lives in the address, so Today can link straight to it.
  const [, navigate] = useLocation();
  const asked = new URLSearchParams(useSearch()).get("status");
  const filter: ApplicationStatus | "all" = APPLICATION_STATUSES.find(s => s === asked) ?? "all";
  const setFilter = (next: ApplicationStatus | "all") =>
    navigate(next === "all" ? "/applications" : `/applications?status=${next}`, { replace: true });
  useEffect(() => {
    document.title = "Applications | HexaCV";
  }, []);

  const all = query.data ?? [];
  const shown = filter === "all" ? all : all.filter(a => a.status === filter);
  const count = (status: ApplicationStatus) => all.filter(a => a.status === status).length;
  const stats = applicationStats(all, localToday());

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
            <div className="grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-8" role="group" aria-label="Filter by stage">
              {(["all", ...APPLICATION_STATUSES] as const).map(status => {
                const total = status === "all" ? all.length : count(status);
                const active = filter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(status)}
                    className={cn(
                      "flex min-h-16 flex-col items-center justify-center px-1 py-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      active ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
                    )}
                  >
                    <span className={cn("font-display text-xl", !active && !total && "text-muted-foreground")}>{total}</span>
                    <span className={cn("text-[11px] leading-tight", !active && "text-muted-foreground")}>
                      {status === "all" ? "All" : STATUS_LABEL[status]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {stats.sent > 0 && (
            <p className="text-sm text-muted-foreground">
              {stats.sent} sent · {stats.interviews} reached an interview ({stats.interviewRate}%) · {stats.offers} offers · {stats.rejected} not selected
            </p>
          )}
          {stats.upcoming.length > 0 && (
            <section className="rounded-xl border border-primary/40 p-4">
              <h2 className="font-display text-lg">Coming interviews</h2>
              <ul className="mt-1 text-sm">
                {stats.upcoming.map(a => (
                  <li key={a.id}>
                    <Link href={`/applications/${a.id}`} className="underline">
                      {new Date(a.interviewAt!).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}: {a.title}, {a.company}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {all.length > 0 && !shown.length && (
            <p className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">
              Nothing at this stage.
            </p>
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
                {deliveryLine(app) ?? (app.appliedAt ? `Applied ${ago(app.appliedAt)}` : `Updated ${ago(app.updatedAt)}`)}
                {followUpDue(app) && <span className="ml-2 font-semibold text-foreground">Follow-up due</span>}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
