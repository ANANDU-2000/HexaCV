/** The tracker: every application and where it stands. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Chip, SignInPrompt, ago } from "@/components/jobs/parts";
import { track } from "@/lib/analytics";
import { selectClass } from "@/components/jobs/parts";
import { APPLICATION_VIEWS, inView, localToday, nextStep, type ApplicationView } from "@/lib/today";
import { applicationStats } from "@shared/applicationStats";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { APPLICATION_STATUSES, STATUS_LABEL, type ApplicationStatus, type ApplicationSummary } from "@shared/applications";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation, useSearch } from "wouter";

/** Says how an application went out, so an emailed one reads differently from one applied on a website. */
function deliveryLine({ delivery }: ApplicationSummary): string | null {
  if (!delivery || delivery.status === "cancelled") return null;
  if (delivery.status === "scheduled") return delivery.test ? "Test email waiting" : "Email waiting to be sent";
  if (delivery.status === "sent") return delivery.test ? `Test email sent to you ${ago(delivery.at)}` : `Email sent ${ago(delivery.at)}`;
  return "Email needs your attention";
}

/** Past this many, scanning the list is slower than typing a name. */
const SEARCH_FROM = 8;

function Card({ app }: { app: ApplicationSummary }) {
  const utils = trpc.useUtils();
  const save = trpc.applications.save.useMutation({
    onSuccess: (_, { status }) => {
      if (status === "applied" && app.status !== "applied") track("application_applied");
      toast.success(`${app.company}: ${STATUS_LABEL[status!]}.`);
      void utils.applications.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const next = nextStep(app);
  return (
    <article className="relative rounded-xl border border-border bg-card p-4 hover:border-primary/40">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg">
            {/* The link covers the whole card; the status list sits above it. */}
            <Link href={`/applications/${app.id}`} className="text-foreground no-underline after:absolute after:inset-0 after:rounded-xl">
              {app.title}
            </Link>
          </h2>
          <p className="text-sm text-muted-foreground">{app.company}</p>
        </div>
        <Chip tone={app.status === "draft" ? "missing" : "have"}>{STATUS_LABEL[app.status]}</Chip>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {deliveryLine(app) ?? (app.appliedAt ? `Applied ${ago(app.appliedAt)}` : `Updated ${ago(app.updatedAt)}`)}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className={cn("text-sm", next?.due && "font-semibold")}>{next ? `Next: ${next.text}` : "Closed"}</p>
        <select
          className={cn(selectClass, "relative z-10")}
          aria-label={`Status of ${app.title} at ${app.company}`}
          value={app.status}
          disabled={save.isPending}
          onChange={e => save.mutate({ id: app.id, status: e.target.value as ApplicationStatus })}
        >
          {APPLICATION_STATUSES.map(status => (
            <option key={status} value={status}>{STATUS_LABEL[status]}</option>
          ))}
        </select>
      </div>
    </article>
  );
}

export default function Applications() {
  const { user } = useAuth();
  const query = trpc.applications.list.useQuery(undefined, { enabled: !!user });
  // The chosen view lives in the address, so Home can link straight to it.
  const [, navigate] = useLocation();
  const asked = new URLSearchParams(useSearch()).get("view");
  const view: ApplicationView = APPLICATION_VIEWS.find(v => v.id === asked)?.id ?? "all";
  const setView = (next: ApplicationView) => navigate(next === "all" ? "/applications" : `/applications?view=${next}`, { replace: true });
  useEffect(() => {
    document.title = "Applications | HexaCV";
  }, []);

  const [search, setSearch] = useState("");
  const all = query.data ?? [];
  const searching = all.length >= SEARCH_FROM;
  const words = searching ? search.trim().toLowerCase() : "";
  const inChosen = all.filter(a => inView(a, view));
  const shown = words ? inChosen.filter(a => `${a.title} ${a.company}`.toLowerCase().includes(words)) : inChosen;
  const stats = applicationStats(all, localToday());

  return (
    <DashboardLayout>
      <div className="max-w-3xl">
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
            <div className="grid grid-cols-5 gap-px overflow-hidden rounded-xl border border-border bg-border" role="group" aria-label="Which applications">
              {APPLICATION_VIEWS.map(({ id, label }) => {
                const total = all.filter(a => inView(a, id)).length;
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setView(id)}
                    className={cn(
                      "flex min-h-16 flex-col items-center justify-center px-1 py-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      active ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
                    )}
                  >
                    <span className={cn("font-display text-xl", !active && !total && "text-muted-foreground")}>{total}</span>
                    <span className={cn("text-[11px] leading-tight", !active && "text-muted-foreground")}>{label}</span>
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

          {searching && (
            <Input type="search" className="h-11" aria-label="Search applications" placeholder="Search by job or company" value={search} onChange={e => setSearch(e.target.value)} />
          )}

          {all.length > 0 && !shown.length && (
            <div className="rounded-xl border border-border p-6 text-center text-sm">
              {words && inChosen.length ? (
                <>
                  <p className="text-muted-foreground">No applications here match “{search.trim()}”.</p>
                  <Button variant="outline" className="mt-3 h-11" onClick={() => setSearch("")}>Clear search</Button>
                </>
              ) : view === "submit" ? (
                <>
                  <p className="text-muted-foreground">Nothing is waiting to be submitted.</p>
                  <Button asChild variant="outline" className="mt-3 h-11"><Link href="/jobs">Browse jobs</Link></Button>
                </>
              ) : view === "scheduled" ? (
                <>
                  <p className="text-muted-foreground">No emails are waiting to go.</p>
                  <Button asChild variant="outline" className="mt-3 h-11"><Link href="/auto-apply">Open Auto Apply</Link></Button>
                </>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    {view === "sent"
                      ? "Nothing is marked as applied."
                      : "No replies recorded yet. When an employer writes back, change that application's status."}
                  </p>
                  <Button variant="outline" className="mt-3 h-11" onClick={() => setView("all")}>Show all applications</Button>
                </>
              )}
            </div>
          )}

          {query.data?.length === 0 && (
            <div className="rounded-xl border border-border p-6 text-center">
              <p className="font-display text-lg">No applications yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Open a job and choose “Prepare and apply”.
              </p>
              <Button asChild className="mt-4 h-11">
                <Link href="/jobs">Browse jobs</Link>
              </Button>
            </div>
          )}

          {shown.map(app => <Card key={app.id} app={app} />)}
        </div>
      </div>
    </DashboardLayout>
  );
}
