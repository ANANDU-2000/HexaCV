/** The tracker: every application and where it stands. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { SignInPrompt, ago } from "@/components/jobs/parts";
import { track } from "@/lib/analytics";
import { selectClass } from "@/components/jobs/parts";
import { APPLICATION_VIEWS, inView, localToday, nextStep, type ApplicationView } from "@/lib/today";
import { applicationStats } from "@shared/applicationStats";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { PageHead } from "@/shared/layout/AppPage";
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

/** A table row from 768px; below that, the same cells with their names beside them. */
function Row({ app }: { app: ApplicationSummary }) {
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
    <tr className="block border-b border-border py-4 align-middle md:table-row md:py-0 md:hover:bg-muted">
      <th scope="row" className="block text-left font-normal md:table-cell md:py-3 md:pl-3 md:pr-4">
        <Link href={`/applications/${app.id}`} className="flex min-h-11 flex-col justify-center text-foreground no-underline hover:underline">
          <span className="font-semibold">{app.title}</span>
          <span className="text-sm text-muted-foreground">{app.company}</span>
        </Link>
      </th>
      <td className="mt-1 flex gap-3 text-sm md:mt-0 md:table-cell md:px-4">
        <span className="w-16 shrink-0 text-muted-foreground md:hidden">Next</span>
        <span className={cn(next?.due && "font-semibold text-warning", !next && "text-muted-foreground")}>{next?.text ?? "Closed"}</span>
      </td>
      <td className="mt-1.5 flex gap-3 text-sm text-muted-foreground md:mt-0 md:table-cell md:px-4">
        <span className="w-16 shrink-0 md:hidden">Latest</span>
        {deliveryLine(app) ?? (app.appliedAt ? `Applied ${ago(app.appliedAt)}` : `Updated ${ago(app.updatedAt)}`)}
      </td>
      <td className="mt-2 flex items-center gap-3 md:mt-0 md:table-cell md:py-3 md:pl-4 md:pr-3">
        <span className="w-16 shrink-0 text-sm text-muted-foreground md:hidden">Stage</span>
        <select
          className={cn(selectClass, "w-full md:w-44")}
          aria-label={`Status of ${app.title} at ${app.company}`}
          value={app.status}
          disabled={save.isPending}
          onChange={e => save.mutate({ id: app.id, status: e.target.value as ApplicationStatus })}
        >
          {APPLICATION_STATUSES.map(status => (
            <option key={status} value={status}>
              {STATUS_LABEL[status]}
            </option>
          ))}
        </select>
      </td>
    </tr>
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

  const empty =
    words && inChosen.length
      ? { text: `No applications here match “${search.trim()}”.`, action: <Button variant="outline" className="h-11" onClick={() => setSearch("")}>Clear search</Button> }
      : view === "submit"
        ? { text: "Nothing is waiting to be submitted.", action: <Button asChild variant="outline" className="h-11"><Link href="/jobs">Browse jobs</Link></Button> }
        : view === "scheduled"
          ? { text: "No emails are waiting to go.", action: <Button asChild variant="outline" className="h-11"><Link href="/auto-apply">Open Auto Apply</Link></Button> }
          : {
              text: view === "sent" ? "Nothing is marked as applied." : "No replies recorded yet. When an employer writes back, change that application's status.",
              action: <Button variant="outline" className="h-11" onClick={() => setView("all")}>Show all applications</Button>,
            };

  return (
    <DashboardLayout>
      <PageHead
        title="Applications"
        intro={
          stats.sent > 0
            ? `${stats.sent} sent. ${stats.interviews} reached an interview (${stats.interviewRate}%). ${stats.offers} ${stats.offers === 1 ? "offer" : "offers"}, ${stats.rejected} not selected.`
            : "What you're preparing, what you've sent, and what to do next on each."
        }
        actions={
          user && (
            <Button asChild variant="outline" className="h-11">
              <Link href="/apply/new">
                <Plus className="size-4" aria-hidden /> Add a job from elsewhere
              </Link>
            </Button>
          )
        }
      />

      {!user && (
        <div className="mt-8">
          <SignInPrompt title="Keep track of what you sent" body="Log in to prepare and track applications." />
        </div>
      )}
      {query.isLoading && user && <Skeleton className="mt-8 h-64" />}
      {query.isError && (
        <div role="alert" className="mt-8">
          <p>{query.error.message}</p>
          <Button variant="outline" className="mt-3 h-11" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {query.data?.length === 0 && (
        <div className="mt-8 border-t border-border py-8">
          <h2 className="type-title">No applications yet</h2>
          <p className="mt-1 text-muted-foreground">Open a job and choose “Prepare and apply”.</p>
          <Button asChild className="mt-5 h-11">
            <Link href="/jobs">Browse jobs</Link>
          </Button>
        </div>
      )}

      {all.length > 0 && (
        <>
          {stats.upcoming.length > 0 && (
            <section className="mt-8 rounded-xl bg-muted p-5">
              <h2 className="type-title">Coming interviews</h2>
              <ul className="mt-2 divide-y divide-border">
                {stats.upcoming.map(a => (
                  <li key={a.id}>
                    <Link href={`/applications/${a.id}`} className="flex min-h-11 flex-wrap items-center gap-x-4 py-2 text-foreground no-underline hover:underline">
                      <span className="font-medium">{new Date(a.interviewAt!).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                      <span>
                        {a.title}, {a.company}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:border-b md:border-border">
            <div className="-mx-1 flex flex-wrap gap-x-5" role="group" aria-label="Which applications">
              {APPLICATION_VIEWS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                  className={cn(
                    "-mb-px flex min-h-11 min-w-11 items-center gap-1.5 border-b-2 px-1 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    view === id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                  <span className="tabular-nums">{all.filter(a => inView(a, id)).length}</span>
                </button>
              ))}
            </div>
            {searching && (
              <Input type="search" className="mb-2 h-11 w-full md:w-72" aria-label="Search applications" placeholder="Search by job or company" value={search} onChange={e => setSearch(e.target.value)} />
            )}
          </div>

          {shown.length ? (
            <table className="block w-full border-t border-border md:mt-4 md:table md:border-t-0">
              <caption className="sr-only">Your applications</caption>
              <thead className="hidden md:table-header-group">
                <tr className="bg-muted text-left text-sm text-muted-foreground">
                  <th scope="col" className="rounded-l-lg py-2.5 pl-3 pr-4 font-medium">Job</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Next</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Latest</th>
                  <th scope="col" className="rounded-r-lg py-2.5 pl-4 pr-3 font-medium">Stage</th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {shown.map(app => (
                  <Row key={app.id} app={app} />
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-8">
              <p>{empty.text}</p>
              <div className="mt-4">{empty.action}</div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
