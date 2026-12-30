/** Where listings come from, and the listings themselves. */
import { useState } from "react";
import { toast } from "sonner";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { JobSourceType } from "@shared/jobs";
import { Card, muted, State, when } from "./parts";

const STATE = {
  failing: { label: "Failing", className: "text-destructive" },
  check: { label: "Check", className: "text-warning" },
  ok: { label: "OK", className: "text-primary" },
  off: { label: "Off", className: "text-muted-foreground" },
};

const TYPE_LABEL = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  jsearch: "JSearch",
  technopark: "Technopark",
  infopark: "Infopark",
};

function Sources() {
  const utils = trpc.useUtils();
  const list = trpc.jobSources.list.useQuery();
  const done = () => utils.jobSources.list.invalidate();
  const options = { onSuccess: done, onError: (e: { message: string }) => toast.error(e.message) };
  const setEnabled = trpc.jobSources.setEnabled.useMutation(options);
  const remove = trpc.jobSources.remove.useMutation(options);
  const saveSettings = trpc.jobSources.saveSettings.useMutation({
    ...options,
    onSuccess: () => {
      toast.success("Schedule saved.");
      void done();
    },
  });
  const refresh = trpc.jobSources.refresh.useMutation({
    ...options,
    onSuccess: r => {
      toast.success(`${r.open} open jobs. ${r.added} new, ${r.closed} closed, ${r.failed} sources failed.`);
      void utils.invalidate();
    },
  });
  const [type, setType] = useState<JobSourceType>("greenhouse");
  const [token, setToken] = useState("");
  const [company, setCompany] = useState("");
  const add = trpc.jobSources.add.useMutation({
    ...options,
    onSuccess: () => {
      setToken("");
      setCompany("");
      void done();
    },
  });

  return (
    <State query={list}>
      {list.data && (
        <Card
          title="Sources"
          action={
            <Button className="min-h-11" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
              {refresh.isPending ? "Refreshing…" : "Refresh now"}
            </Button>
          }
        >
          <p className={muted}>
            {list.data.openJobs.toLocaleString("en-IN")} open jobs · last refresh {when(list.data.updatedAt)} · JSearch{" "}
            {list.data.searchConfigured
              ? `${list.data.searchRequestsThisMonth} of ${list.data.settings.searchMonthlyLimit} requests this month`
              : "off (no API key)"}
          </p>
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const value = (name: string) => Number(form.get(name));
              saveSettings.mutate({
                intervalHours: value("intervalHours"),
                searchIntervalHours: value("searchIntervalHours"),
                searchMonthlyLimit: value("searchMonthlyLimit"),
              });
            }}
          >
            {(
              [
                ["intervalHours", "Boards every (hours)"],
                ["searchIntervalHours", "Searches every (hours)"],
                ["searchMonthlyLimit", "JSearch requests per month"],
              ] as const
            ).map(([name, label]) => (
              <label key={name} className="text-xs font-semibold">
                {label}
                <Input name={name} type="number" min={0} defaultValue={list.data.settings[name]} className="mt-1 min-h-11 w-44" />
              </label>
            ))}
            <Button type="submit" variant="outline" className="min-h-11" disabled={saveSettings.isPending}>
              Save schedule
            </Button>
          </form>
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              add.mutate({ type, token, company });
            }}
          >
            <select aria-label="Source type" className={selectClass} value={type} onChange={e => setType(e.target.value as JobSourceType)}>
              <option value="greenhouse">Greenhouse board</option>
              <option value="lever">Lever board</option>
              <option value="ashby">Ashby board</option>
              <option value="smartrecruiters">SmartRecruiters board</option>
              <option value="jsearch">JSearch query</option>
            </select>
            <Input
              aria-label={type === "jsearch" ? "Search query" : "Board name"}
              placeholder={type === "jsearch" ? "python developer jobs in Pune" : "Board name from the careers URL"}
              value={token}
              onChange={e => setToken(e.target.value)}
              className="min-h-11 w-full sm:w-72"
              required
            />
            {type !== "jsearch" && (
              <Input aria-label="Company name" placeholder="Company name" value={company} onChange={e => setCompany(e.target.value)} className="min-h-11 w-full sm:w-52" required />
            )}
            <Button type="submit" className="min-h-11" disabled={add.isPending}>Add source</Button>
          </form>
          <p className="mt-3 text-sm font-semibold">
            {(["failing", "check", "ok", "off"] as const)
              .map(state => `${list.data.sources.filter(s => s.health.state === state).length} ${STATE[state].label.toLowerCase()}`)
              .join(" · ")}
          </p>
          <ul className="divide-y divide-border">
            {list.data.sources.map(source => (
              <li key={source.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">
                    {source.company || (source.type === "jsearch" ? source.token : TYPE_LABEL[source.type])}{" "}
                    <span className={STATE[source.health.state].className}>· {STATE[source.health.state].label}</span>
                  </p>
                  <p className={muted}>
                    {TYPE_LABEL[source.type]} · {source.health.open} open · {source.health.newThisWeek} new in 7 days ·{" "}
                    {source.health.byEmail} take a CV by email
                    {source.health.needYes > 0 && ` · ${source.health.needYes} more need a yes`}
                  </p>
                  <p className="text-xs text-muted-foreground">Last brought jobs {when(source.lastOkAt)}</p>
                  {source.health.note && <p className={`break-words text-xs ${STATE[source.health.state].className}`}>{source.health.note}</p>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" className="min-h-11" onClick={() => setEnabled.mutate({ id: source.id, enabled: !source.enabled })}>
                    {source.enabled ? "Turn off" : "Turn on"}
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => {
                      if (window.confirm(`Remove ${source.company || source.token}? Its jobs close at the next refresh.`)) {
                        remove.mutate({ id: source.id });
                      }
                    }}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className={`${muted} mt-2`}>Turning a source off or removing it takes effect at the next refresh.</p>
        </Card>
      )}
    </State>
  );
}

function Listings() {
  const utils = trpc.useUtils();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const query = trpc.admin.listings.useQuery({ q, page });
  const setRemoved = trpc.admin.setListingRemoved.useMutation({
    onSuccess: (_, input) => {
      toast.success(input.removed ? "Listing removed from search." : "Listing restored.");
      void utils.admin.listings.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const data = query.data;
  return (
    <Card title="Listings">
      <form
        className="mb-3 flex flex-wrap gap-2"
        onSubmit={e => {
          e.preventDefault();
          setQ(text.trim());
          setPage(1);
        }}
      >
        <Input aria-label="Search listings" placeholder="Title, company or city" value={text} onChange={e => setText(e.target.value)} className="min-h-11 w-full sm:w-72" />
        <Button type="submit" variant="outline" className="min-h-11">Search</Button>
      </form>
      <State query={query} empty={data?.total === 0 && "No listings match."}>
        <ul className="divide-y divide-border">
          {data?.jobs.map(job => (
            <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className="break-words text-sm font-semibold underline">
                  {job.title}
                </a>
                <p className={muted}>
                  {job.company} · {job.location} · {job.source}
                  {job.duplicate && " · hidden as a duplicate"}
                  {job.removed && " · removed by an admin"}
                </p>
              </div>
              <Button variant="ghost" className="min-h-11" disabled={setRemoved.isPending} onClick={() => setRemoved.mutate({ id: job.id, removed: !job.removed })}>
                {job.removed ? "Restore" : "Remove"}
              </Button>
            </li>
          ))}
        </ul>
        {data && data.pages > 1 && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <Button variant="outline" className="min-h-11" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className={muted}>Page {page} of {data.pages}</span>
            <Button variant="outline" className="min-h-11" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </State>
    </Card>
  );
}

export default function Jobs() {
  return (
    <div className="space-y-4">
      <Sources />
      <Listings />
    </div>
  );
}
