/** Every application: where it stands, its dates, what to do next, and the emails waiting to go. */
import { useAuth } from "@/_core/hooks/useAuth";
import ItemActions from "@/components/automation/ItemActions";
import DashboardLayout from "@/components/DashboardLayout";
import { companyDomain } from "@shared/brand";
import { CompanyTile, SignInPrompt, ago, selectClass } from "@/components/jobs/parts";
import { track } from "@/lib/analytics";
import { APPLICATION_SORTS, sortApplications, type ApplicationSort } from "@/lib/lists";
import { queueGroups } from "@/lib/queue";
import { APPLICATION_VIEWS, inView, localToday, nextStep, type ApplicationView } from "@/lib/today";
import { applicationStats } from "@shared/applicationStats";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { EmptyArt, ProgressArt } from "@/shared/ui/Illustrations";
import { APPLICATION_STATUSES, STATUS_LABEL, type ApplicationStatus, type ApplicationSummary } from "@shared/applications";
import { QUEUE_LABEL, type QueueItem } from "@shared/automation";
import { ExternalLink, Plus, Search, Settings2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation, useSearch } from "wouter";
import { setupHref } from "@/lib/setup";

type WorkspaceTab = ApplicationView | "queue";

const moment = (iso: string, timezone: string) =>
  new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  });

const channelLabel = ({ delivery }: ApplicationSummary): string => {
  if (!delivery || delivery.status === "cancelled") return "Website";
  if (delivery.test) return "Test email";
  return "Gmail";
};

const deliverySummary = ({ delivery }: ApplicationSummary): string | null => {
  if (!delivery || delivery.status === "cancelled") return null;
  if (delivery.status === "scheduled") return delivery.test ? "Test email queued" : "Email queued";
  if (delivery.status === "sent") return delivery.test ? `Test sent ${ago(delivery.at)}` : `Sent ${ago(delivery.at)}`;
  return "Needs attention";
};

const day = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const interviewLabel = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const statusTone = (status: ApplicationStatus): string => {
  if (status === "interview" || status === "offer") return "border-[color:var(--success)]/30 bg-success-soft text-[color:var(--success)]";
  if (status === "applied" || status === "replied") return "border-primary/25 bg-[color:var(--primary-soft)] text-[color:var(--primary-dark)]";
  if (status === "rejected" || status === "withdrawn") return "border-border bg-muted text-muted-foreground";
  return "border-input bg-card text-foreground";
};

function queueTone(item: QueueItem): string {
  if (item.bouncedAt || item.status === "failed") return "border-destructive/30 bg-destructive-soft text-destructive";
  if (item.status === "confirm") return "border-warning/30 bg-warning-soft text-warning";
  if (item.status === "sent") return "border-[color:var(--success)]/30 bg-success-soft text-[color:var(--success)]";
  if (item.status === "cancelled") return "border-border bg-muted text-muted-foreground";
  return "border-primary/25 bg-[color:var(--primary-soft)] text-[color:var(--primary-dark)]";
}

function QueueSection({ title, items, timezone }: { title: string; items: QueueItem[]; timezone: string }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold text-muted-foreground">
        {title} <span className="font-normal tabular-nums">({items.length})</span>
      </h2>
      <ul className="divide-y divide-[color:var(--border-subtle)] overflow-hidden rounded-xl border border-border bg-card">
        {items.map(item => (
          <li key={item.id} className="px-4 py-3.5 transition-colors hover:bg-muted/40">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <Link href={`/applications/${item.applicationId}`} className="min-w-0 text-foreground no-underline hover:underline">
                <span className="block truncate text-sm font-semibold">{item.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {item.company} · {item.test ? "test email to you" : item.to}
                </span>
              </Link>
              <span className={cn("inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-medium", queueTone(item))}>
                {item.bouncedAt ? "Bounced" : QUEUE_LABEL[item.status]}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {item.status === "sent" && item.sentAt
                ? `Sent ${moment(item.sentAt, timezone)}`
                : item.status === "scheduled"
                  ? `Scheduled after ${moment(item.scheduledAt, timezone)}`
                  : item.status === "confirm"
                    ? "Listed as a contact email on the posting — confirm if your application should go there."
                    : (item.error ?? "")}
            </p>
            <div className="mt-2.5">
              <ItemActions item={item} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatusSelect({ app }: { app: ApplicationSummary }) {
  const utils = trpc.useUtils();
  const save = trpc.applications.save.useMutation({
    onSuccess: (_, { status }) => {
      if (status === "applied" && app.status !== "applied") track("application_applied");
      toast.success(`${app.company}: ${STATUS_LABEL[status!]}.`);
      void utils.applications.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  return (
    <select
      aria-label={`Status of ${app.title} at ${app.company}`}
      value={app.status}
      disabled={save.isPending}
      onClick={e => e.stopPropagation()}
      onChange={e => save.mutate({ id: app.id, status: e.target.value as ApplicationStatus })}
      className={cn(
        "h-8 shrink-0 rounded-lg border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 md:w-[136px]",
        statusTone(app.status)
      )}
    >
      {APPLICATION_STATUSES.map(status => (
        <option key={status} value={status} className="bg-card text-foreground">
          {STATUS_LABEL[status]}
        </option>
      ))}
    </select>
  );
}

function FollowUpControl({ app }: { app: ApplicationSummary }) {
  const utils = trpc.useUtils();
  const save = trpc.applications.save.useMutation({
    onSuccess: () => {
      toast.success(`Follow-up updated for ${app.company}.`);
      void utils.applications.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const next = nextStep(app);
  if (!next && !app.followUpDate) return <span className="text-sm text-muted-foreground">Closed</span>;

  return (
    <label
      onClick={e => e.stopPropagation()}
      className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground"
    >
      <input
        type="date"
        aria-label={`Follow-up date for ${app.title} at ${app.company}`}
        value={app.followUpDate ?? ""}
        disabled={save.isPending}
        onChange={e => save.mutate({ id: app.id, followUpDate: e.target.value || null })}
        className={cn(
          "h-8 rounded-lg border border-input bg-card px-2 text-sm tabular-nums text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11",
          next?.due && "font-medium text-warning"
        )}
      />
    </label>
  );
}

function Inspector({ app, onClose }: { app: ApplicationSummary; onClose: () => void }) {
  const next = nextStep(app);
  const delivery = deliverySummary(app);

  return (
    <aside aria-label="Selected application details" className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-2 border-b border-[color:var(--border-subtle)] pb-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-foreground">{app.title}</h2>
          <p className="truncate text-sm text-muted-foreground">{app.company}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <dl className="divide-y divide-[color:var(--border-subtle)] text-sm">
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="text-sm text-muted-foreground">Status</dt>
          <dd><StatusSelect app={app} /></dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="text-sm text-muted-foreground">Channel</dt>
          <dd className="text-sm">{channelLabel(app)}</dd>
        </div>
        {delivery && (
          <div className="flex items-center justify-between gap-3 py-3">
            <dt className="text-sm text-muted-foreground">Email</dt>
            <dd className="text-sm">{delivery}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="text-sm text-muted-foreground">Applied</dt>
          <dd className="text-sm tabular-nums">{app.appliedAt ? day(app.appliedAt) : "Not yet"}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="text-sm text-muted-foreground">Interview</dt>
          <dd className="text-sm tabular-nums">{app.interviewAt ? interviewLabel(app.interviewAt) : "None set"}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="text-sm text-muted-foreground">Follow-up</dt>
          <dd><FollowUpControl app={app} /></dd>
        </div>
        {next && (
          <div className="py-3">
            <dt className="text-sm text-muted-foreground">Next step</dt>
            <dd className={cn("mt-1 text-sm", next.due ? "font-medium text-warning" : "text-foreground")}>{next.text}</dd>
          </div>
        )}
      </dl>

      <Button asChild className="mt-4 w-full">
        <Link href={`/applications/${app.id}`}>
          Open full application <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </Button>
    </aside>
  );
}

/** A date in the row; on a phone only when there is one. */
function Dated({ label, value }: { label: string; value: string | null }) {
  return (
    <p className={cn("items-center justify-between gap-3 text-sm tabular-nums md:hidden lg:block", value ? "flex" : "hidden")}>
      <span className="text-muted-foreground md:hidden">{label}</span>
      <span className={value ? "" : "text-muted-foreground"}>{value || "Not set"}</span>
    </p>
  );
}

const columns = "md:grid-cols-[minmax(0,1fr)_136px_150px] lg:grid-cols-[minmax(0,1fr)_136px_72px_116px_150px]";

export default function Applications() {
  const { user } = useAuth();
  const query = trpc.applications.list.useQuery(undefined, { enabled: !!user });
  const automation = trpc.automation.overview.useQuery(undefined, { enabled: !!user, refetchInterval: 60_000 });
  const [, navigate] = useLocation();
  const asked = new URLSearchParams(useSearch()).get("view");
  const view: WorkspaceTab = asked === "queue" ? "queue" : (APPLICATION_VIEWS.find(v => v.id === asked)?.id ?? "all");
  const setView = (next: WorkspaceTab) => navigate(next === "all" ? "/applications" : `/applications?view=${next}`, { replace: true });

  useEffect(() => {
    document.title = "Applications | HexaCV";
  }, []);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ApplicationSort>("changed");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const all = query.data ?? [];
  const queueItems = automation.data?.items ?? [];
  const queue = queueGroups(queueItems);
  const queueActionCount = queue.needsYou.length + queue.waiting.length;
  const timezone = automation.data?.rule.timezone ?? "Asia/Kolkata";
  const agentStatus = automation.data?.rule.status ?? "off";
  const testMode = !!(automation.data?.rule.safeMode || automation.data?.settings.forceSafeMode);

  const words = view !== "queue" ? search.trim().toLowerCase() : "";
  const inChosen = view === "queue" ? [] : all.filter(a => inView(a, view));
  const found = words ? inChosen.filter(a => `${a.title} ${a.company}`.toLowerCase().includes(words)) : inChosen;
  const shown = sortApplications(found, sort);
  const stats = applicationStats(all, localToday());
  const selectedApp = shown.find(a => a.id === selectedId) ?? null;

  const tabs: { id: WorkspaceTab; label: string; count: number }[] = [
    ...APPLICATION_VIEWS.map(({ id, label }) => ({ id, label, count: all.filter(a => inView(a, id)).length })),
    { id: "queue", label: "Queue", count: queueActionCount || queueItems.length },
  ];

  const statusDot =
    agentStatus === "active"
      ? "bg-[color:var(--success)]"
      : agentStatus === "paused"
        ? "bg-warning"
        : "bg-muted-foreground";

  return (
    <DashboardLayout>
      <div className="space-y-5 pb-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="type-page">Applications</h1>
            {user && stats.sent > 0 && (
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                {stats.sent} sent · {stats.interviews} interviews ({stats.interviewRate}%) · {stats.offers} offers · {stats.rejected} closed
              </p>
            )}
          </div>
          {user && (
            <div className="flex items-center gap-2">
              <Button asChild variant="outline">
                <Link href="/auto-apply">
                  <Settings2 className="h-4 w-4" aria-hidden /> Auto Apply
                </Link>
              </Button>
              <Button asChild>
                <Link href="/apply/new">
                  <Plus className="h-4 w-4" aria-hidden /> Add job
                </Link>
              </Button>
            </div>
          )}
        </div>

        {!user && <SignInPrompt title="Keep track of what you sent" body="Log in to prepare, queue and track applications." />}
        {query.isError && (
          <div role="alert">
            <p className="text-sm text-destructive">{query.error.message}</p>
            <Button variant="outline" className="mt-3" onClick={() => query.refetch()}>Try again</Button>
          </div>
        )}

        {user && (
          <nav aria-label="Application views" className="flex gap-5 overflow-x-auto border-b border-border">
            {tabs.map(({ id, label, count }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setView(id)}
                  className={cn(
                    "relative inline-flex h-11 shrink-0 items-center gap-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{label}</span>
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-xs tabular-nums",
                      active ? "bg-[color:var(--primary-soft)] text-[color:var(--primary-dark)]" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                  {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" aria-hidden />}
                </button>
              );
            })}
          </nav>
        )}

        {user && (view === "queue" || agentStatus !== "off") && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-border bg-card px-4 py-1 text-sm">
            <div className="flex flex-wrap items-center gap-2 text-foreground">
              <span className={cn("h-2 w-2 rounded-full", statusDot)} aria-hidden />
              <span className="font-medium">
                Auto Apply by email is {agentStatus === "active" ? "on" : agentStatus === "paused" ? "paused" : "off"}
              </span>
              {automation.data && (
                <span className="text-muted-foreground tabular-nums">
                  · {automation.data.used.today} sent today · {automation.data.used.month} in 30 days
                  {testMode ? " · Test mode" : ""}
                </span>
              )}
            </div>
            <Link
              href={automation.data ? setupHref(automation.data.rule) : "/auto-apply"}
              className="inline-flex h-11 items-center font-medium text-primary hover:underline"
            >
              {agentStatus === "off" ? "Set it up" : "Change settings"}
            </Link>
          </div>
        )}

        {/* Upcoming interviews notice */}
        {user && view !== "queue" && stats.upcoming.length > 0 && (
          <div className="rounded-lg border border-[color:var(--success)]/30 bg-success-soft px-4 py-2.5 text-sm text-foreground">
            <span className="font-medium text-[color:var(--success)]">Upcoming interviews: </span>
            {stats.upcoming.map((a, i) => (
              <span key={a.id}>
                {i > 0 && " · "}
                <Link href={`/applications/${a.id}`} className="underline">
                  {new Date(a.interviewAt!).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} — {a.company}
                </Link>
              </span>
            ))}
          </div>
        )}

        {/* QUEUE TAB */}
        {view === "queue" && user && (
          <div className="space-y-5">
            <p className="max-w-[70ch] text-sm text-muted-foreground">
              Auto Apply sends an email from your own Gmail to a listed address. It never fills in or submits a form on an employer's website.
            </p>
            {automation.isLoading && <Skeleton className="h-28 rounded-xl" />}
            {automation.isError && <p className="text-sm text-destructive">{automation.error.message}</p>}
            {!automation.isLoading && !queueItems.length && (
              <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
                <EmptyArt className="mx-auto" />
                <h2 className="type-title mt-4">Email queue is empty</h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                  Emails prepared by Auto Apply or scheduled from an application page appear here before they go out.
                </p>
              </div>
            )}
            <QueueSection title="Needs your attention" items={queue.needsYou} timezone={timezone} />
            <QueueSection title="Waiting to send" items={queue.waiting} timezone={timezone} />
            <QueueSection title="Sent and cancelled" items={queue.history} timezone={timezone} />
          </div>
        )}

        {/* TRACKER TABLE + INSPECTOR */}
        {view !== "queue" && user && (
          <div className="space-y-4">
            {query.isLoading && <Skeleton className="h-44 rounded-xl" />}

            {all.length > 0 && (
              <div className="flex flex-wrap gap-2">
              <div className="relative min-w-0 basis-full sm:max-w-sm sm:flex-1 sm:basis-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  type="search"
                  className="h-11 pl-9"
                  aria-label="Search applications"
                  placeholder="Search role or company…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <label className="flex min-w-0 basis-full items-center gap-2 text-sm sm:basis-auto">
                <span className="shrink-0 text-muted-foreground">Sort by</span>
                <select className={cn(selectClass, "min-w-0 flex-1")} value={sort} onChange={e => setSort(e.target.value as ApplicationSort)}>
                  {APPLICATION_SORTS.map(({ id, label }) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
              </label>
              </div>
            )}

            {query.data?.length === 0 && (
              <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
                <ProgressArt className="mx-auto" />
                <h2 className="type-title mt-4">No applications yet</h2>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
                  Open any job listing and choose &ldquo;Prepare and apply&rdquo;, or log one manually.
                </p>
                <div className="mt-5 flex justify-center gap-2">
                  <Button asChild>
                    <Link href="/jobs">Browse jobs</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/apply/new">Add manually</Link>
                  </Button>
                </div>
              </div>
            )}

            {all.length > 0 && !shown.length && (
              <div className="rounded-xl border border-border bg-card px-6 py-10 text-center text-sm">
                {words && inChosen.length ? (
                  <>
                    <p className="text-muted-foreground">No applications match &ldquo;{search.trim()}&rdquo;.</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => setSearch("")}>Clear search</Button>
                  </>
                ) : view === "submit" ? (
                  <>
                    <p className="text-muted-foreground">Nothing is waiting to be submitted.</p>
                    <Button asChild variant="outline" size="sm" className="mt-3"><Link href="/jobs">Browse jobs</Link></Button>
                  </>
                ) : view === "scheduled" ? (
                  <>
                    <p className="text-muted-foreground">No emails are scheduled yet.</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => setView("queue")}>Open Queue tab</Button>
                  </>
                ) : (
                  <>
                    <p className="text-muted-foreground">
                      {view === "sent"
                        ? "Nothing is marked as applied yet."
                        : "No replies recorded yet. When an employer responds, update the row's status."}
                    </p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => setView("all")}>Show all</Button>
                  </>
                )}
              </div>
            )}

            {shown.length > 0 && (
              <div className={cn("grid items-start gap-5", selectedApp ? "xl:grid-cols-[minmax(0,1fr)_320px]" : "")}>
                <div className="overflow-hidden rounded-2xl border border-border bg-card">
                  <div className={cn("hidden items-center gap-4 border-b border-border bg-muted px-5 py-2.5 text-sm text-muted-foreground md:grid", columns)}>
                    <span>Role and company</span>
                    <span>Stage</span>
                    <span className="hidden lg:block">Applied</span>
                    <span className="hidden lg:block">Interview</span>
                    <span>Follow-up</span>
                  </div>

                  <ul className="divide-y divide-border">
                    {shown.map(app => {
                      const active = app.id === selectedApp?.id;
                      const delivery = deliverySummary(app);
                      const next = nextStep(app);
                      return (
                        <li
                          key={app.id}
                          onClick={() => setSelectedId(active ? null : app.id)}
                          className={cn("px-4 py-4 transition-colors md:px-5 xl:cursor-pointer", active ? "bg-highlight-wash" : "hover:bg-muted/50")}
                        >
                          <div className={cn("grid items-center gap-x-4 gap-y-3", columns)}>
                            <div className="flex min-w-0 items-start gap-3">
                              <CompanyTile name={app.company} domain={companyDomain({ company: app.company, email: app.delivery?.to })} />
                              <div className="min-w-0">
                                <Link
                                  href={`/applications/${app.id}`}
                                  onClick={e => e.stopPropagation()}
                                  className="block truncate font-semibold text-foreground no-underline hover:text-primary hover:underline"
                                >
                                  {app.title}
                                </Link>
                                <p className="truncate text-sm text-muted-foreground">
                                  {app.company}
                                  {delivery && `, ${delivery.charAt(0).toLowerCase()}${delivery.slice(1)}`}
                                </p>
                                {next && <p className={cn("mt-1 text-sm", next.due ? "font-medium text-warning" : "text-primary")}>{next.text}</p>}
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-3 md:block">
                              <span className="text-sm text-muted-foreground md:hidden">Stage</span>
                              <StatusSelect app={app} />
                            </div>
                            <Dated label="Applied" value={app.appliedAt && day(app.appliedAt)} />
                            <Dated label="Interview" value={app.interviewAt && interviewLabel(app.interviewAt)} />
                            <div className="flex items-center justify-between gap-3 md:block">
                              <span className="text-sm text-muted-foreground md:hidden">Follow-up</span>
                              <FollowUpControl app={app} />
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {selectedApp && (
                  <div className="hidden xl:block">
                    <Inspector app={selectedApp} onClose={() => setSelectedId(null)} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
