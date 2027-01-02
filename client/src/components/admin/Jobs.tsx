/** The listings people see, and where they come from. */
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { pageOf } from "@shared/adminMetrics";
import { isSearchSource, type JobSourceType } from "@shared/jobs";
import { useAddress } from "./ui/address";
import { Ask } from "./ui/Ask";
import { Facts, loneLink, Meter, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { DataTable, Pager, RowLink } from "./ui/DataTable";
import { Drawer } from "./ui/Drawer";
import { Choice, FilterBar, SearchBox, Segments, type Applied } from "./ui/filters";
import { count, plural, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Status } from "./ui/Status";
import { useSaved } from "./ui/useSaved";
import { Views } from "./ui/Views";

const TYPE_LABEL = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  successfactors: "SuccessFactors",
  phenom: "Phenom",
  workable: "Workable",
  jsearch: "JSearch",
  adzuna: "Adzuna",
  jooble: "Jooble",
  technopark: "Technopark",
  infopark: "Infopark",
};

const ADDABLE: { value: JobSourceType; label: string }[] = [
  { value: "greenhouse", label: "Greenhouse board" },
  { value: "lever", label: "Lever board" },
  { value: "ashby", label: "Ashby board" },
  { value: "smartrecruiters", label: "SmartRecruiters board" },
  { value: "successfactors", label: "SuccessFactors site" },
  { value: "phenom", label: "Phenom site" },
  { value: "workable", label: "Workable board" },
  { value: "jsearch", label: "JSearch query" },
  { value: "adzuna", label: "Adzuna search" },
  { value: "jooble", label: "Jooble search" },
];

const STATES = ["shown", "duplicate", "removed"] as const;
const link = "font-medium text-primary underline-offset-4 hover:underline";

export default function Jobs() {
  return (
    <Views
      label="Jobs"
      views={[
        { id: "listings", label: "Listings", body: Listings },
        { id: "sources", label: "Sources", body: Sources },
        { id: "latest", label: "Latest", body: LatestJobs },
        { id: "forms", label: "Company forms", body: Forms },
      ]}
    />
  );
}

type Listing = { id: string; title: string; company: string; location: string; source: string; applyUrl: string; duplicate: boolean; removed: boolean };
const stateOf = (job: Listing) => (job.removed ? "removed" : job.duplicate ? "duplicate" : "shown");

function Listings() {
  const { get, set, page } = useAddress();
  const [q, setQ] = useState("");
  const [place, setPlace] = useState("");
  const state = STATES.find(s => s === get("state"));
  const source = get("source") ?? "";
  const query = trpc.admin.listings.useQuery(
    { q: q || undefined, location: place || undefined, source: source || undefined, state, page },
    { placeholderData: previous => previous }
  );
  const data = query.data;
  const applied: Applied[] = [
    source && { label: source, clear: () => set({ source: null }) },
    place && { label: `In ${place}`, clear: () => { setPlace(""); set({}); } },
  ].filter(item => !!item);
  const clear = () => { setPlace(""); set({ source: null, state: null }); };
  const open = data?.jobs.find(job => job.id === get("open"));
  return (
    <Loaded query={query} loading="metrics">
      {data && (
        <>
          <Segments
            label="Listing state"
            value={state ?? "all"}
            options={[
              { value: "all", label: `All ${count(data.totals.shown + data.totals.duplicate + data.totals.removed)}` },
              { value: "shown", label: `Shown ${count(data.totals.shown)}` },
              { value: "duplicate", label: `Hidden duplicates ${count(data.totals.duplicate)}` },
              { value: "removed", label: `Removed ${count(data.totals.removed)}` },
            ]}
            onChange={value => set({ state: value === "all" ? null : value })}
          />
          <FilterBar
            search={<SearchBox label="Title or company" value={q} onSearch={text => { setQ(text); set({}); }} />}
            filters={
              <>
                <SearchBox label="Place" value={place} onSearch={text => { setPlace(text); set({}); }} className="basis-36 sm:max-w-44" />
                <Choice label="Source" any="Any source" className="max-w-60" value={source} options={data.sources.map(s => ({ value: s.name, label: `${s.name} (${count(s.count)})` }))} onChange={value => set({ source: value })} />
              </>
            }
            applied={applied}
            onClear={clear}
          />
          <Panel flush>
            {data.jobs.length ? (
              <>
                <DataTable
                  caption="Listings"
                  id={job => job.id}
                  rows={data.jobs}
                  busy={query.isPlaceholderData}
                  columns={[
                    { head: "Job", cell: job => <RowLink onClick={() => set({ open: job.id })} title={job.title} sub={job.company} /> },
                    { head: "Place", cell: job => job.location || "—" },
                    { head: "Source", cell: job => <span className="@2xl:whitespace-nowrap">{job.source}</span> },
                    { head: "State", keep: true, cell: job => <Status of={stateOf(job)} /> },
                    { head: "Actions", hideHead: true, cell: job => <Removal job={job} /> },
                  ]}
                />
                <Pager page={page} pages={data.pages} total={data.total} noun={data.total === 1 ? "listing" : "listings"} onPage={next => set({ page: String(next) })} />
              </>
            ) : (
              <Empty title="No listings match" action={<Button variant="outline" size="sm" onClick={() => { setQ(""); clear(); }}>Clear search and filters</Button>}>Try fewer words, or another place.</Empty>
            )}
          </Panel>
          {open && (
            <Drawer
              open
              onClose={() => set({ open: null })}
              title={open.title}
              about={open.company}
              actions={
                <>
                  <Button asChild size="sm" variant="outline"><a href={open.applyUrl} target="_blank" rel="noopener noreferrer">Apply page <ExternalLink aria-hidden /></a></Button>
                  {!open.removed && <Button asChild size="sm" variant="outline"><a href={`/jobs/${open.id}`}>See it as people do</a></Button>}
                  <Removal job={open} />
                </>
              }
            >
              <Facts
                rows={[
                  ["State", <Status of={stateOf(open)} />],
                  ["Company", open.company],
                  ["Place", open.location || "—"],
                  ["Source", open.source],
                  ["Apply link", <a className={link} href={open.applyUrl} target="_blank" rel="noopener noreferrer">{open.applyUrl}</a>],
                  ["Listing ID", <code className="text-xs">{open.id}</code>],
                ]}
              />
              {open.duplicate && <p className={`mt-3 ${muted}`}>The same job is shown from another source, so this copy is hidden.</p>}
            </Drawer>
          )}
        </>
      )}
    </Loaded>
  );
}

function Removal({ job }: { job: Listing }) {
  const saved = useSaved();
  const save = trpc.admin.setListingRemoved.useMutation(saved(job.removed ? "Listing restored." : "Listing removed from search."));
  return (
    <Ask
      title={job.removed ? `Restore ${job.title}?` : `Remove ${job.title}?`}
      text={job.removed ? "People can find it in search again." : "It disappears from search for everyone, and stays gone when its source is read again. You can restore it."}
      action={job.removed ? "Restore" : "Remove"}
      reason="optional"
      destructive={!job.removed}
      pending={save.isPending}
      onConfirm={reason => save.mutate({ id: job.id, removed: !job.removed, reason: reason || undefined })}
    >
      <Button variant="outline" size="sm" disabled={save.isPending} aria-label={`${job.removed ? "Restore" : "Remove"} ${job.title} at ${job.company}`}>{job.removed ? "Restore" : "Remove"}</Button>
    </Ask>
  );
}

function LatestJobs() {
  const latest = trpc.jobSources.latest.useQuery();
  const data = latest.data;
  return (
    <Panel flush title="Latest jobs" about={data && `${count(data.newToday)} new in the last 24 hours. The newest ${count(data.jobs.length)} are listed.`}>
      <Loaded query={latest}>
        {data?.jobs.length ? (
          <DataTable
            caption="Latest jobs"
            id={job => job.id}
            rows={data.jobs}
            columns={[
              { head: "Job", cell: job => <a className={`${link} pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center`} href={`/jobs/${job.id}`}>{job.title}</a> },
              { head: "Company", cell: job => job.company },
              { head: "Place", cell: job => job.location || "—" },
              { head: "Apply", cell: job => (job.byEmail ? "By email" : "Company site") },
              { head: "Found", keep: true, cell: job => when(job.firstSeenAt) },
            ]}
          />
        ) : (
          <Empty title="No jobs yet">They appear after the first refresh, on the Sources tab.</Empty>
        )}
      </Loaded>
    </Panel>
  );
}

const SOURCE_STATES = ["failing", "check", "ok", "off"] as const;
const STATE_NAME = { failing: "Failing", check: "Check", ok: "Working", off: "Off" };

function Sources() {
  const utils = trpc.useUtils();
  const { get, set, page } = useAddress();
  const [q, setQ] = useState("");
  const list = trpc.jobSources.list.useQuery();
  const options = {
    onSuccess: () => void utils.jobSources.list.invalidate(),
    onError: (e: { message: string }) => void toast.error(e.message),
  };
  const setEnabled = trpc.jobSources.setEnabled.useMutation(options);
  const remove = trpc.jobSources.remove.useMutation(options);
  const refresh = trpc.jobSources.refresh.useMutation({
    ...options,
    onSuccess: r => {
      toast.success(`${r.open} open jobs. ${r.added} new, ${r.closed} closed, ${r.failed} sources failed.`);
      void utils.invalidate();
    },
  });
  const data = list.data;
  const state = SOURCE_STATES.find(s => s === get("state"));
  const named = (data?.sources ?? []).map(source => ({ ...source, name: source.company || (isSearchSource(source.type) ? source.token : TYPE_LABEL[source.type]) }));
  const words = q.toLowerCase().trim();
  const shown = pageOf(named.filter(s => (!state || s.health.state === state) && `${s.name} ${s.token} ${TYPE_LABEL[s.type]}`.toLowerCase().includes(words)), page, 25);
  const inState = (wanted: string) => named.filter(s => s.health.state === wanted).length;
  return (
    <Loaded query={list} loading="metrics">
      {data && (
        <>
          <MetricGrid>
            <Metric label="Open jobs" value={count(data.openJobs)} note={`Last refresh ${when(data.updatedAt)}`} />
            <Metric label="Sources working" value={count(inState("ok"))} note={`Of ${count(named.length)}`} />
            <Metric label="Sources failing" value={count(inState("failing"))} note={`${count(inState("check"))} more to check`} />
            <Metric label="JSearch requests this month" value={data.searchConfigured ? count(data.searchRequestsThisMonth) : "Off"} note={data.searchConfigured ? `Of ${count(data.settings.searchMonthlyLimit)}` : "No API key"} />
          </MetricGrid>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <AddSource />
            <Schedule
              key={JSON.stringify(data.settings)}
              settings={data.settings}
              used={data.searchConfigured ? data.searchRequestsThisMonth : null}
              refresh={<Button size="sm" variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}>{refresh.isPending ? "Refreshing…" : "Refresh now"}</Button>}
            />
          </div>
          <Segments
            label="Source state"
            value={state ?? "all"}
            options={[{ value: "all", label: `All ${count(named.length)}` }, ...SOURCE_STATES.map(s => ({ value: s, label: `${STATE_NAME[s]} ${count(inState(s))}` }))]}
            onChange={value => set({ state: value === "all" ? null : value })}
          />
          <FilterBar search={<SearchBox label="Company or type" value={q} onSearch={text => { setQ(text); set({}); }} />} applied={[]} onClear={() => setQ("")} />
          <Panel flush>
            {shown.rows.length ? (
              <>
                <DataTable
                  caption="Job sources"
                  id={source => source.id}
                  rows={shown.rows}
                  columns={[
                    { head: "Source", cell: s => <><span className="block font-medium">{s.name}</span><span className="block text-[13px] text-muted-foreground">{TYPE_LABEL[s.type]}</span></> },
                    { head: "State", cell: s => <><Status of={s.health.state} />{s.health.note && <span className="mt-1 block text-[13px] text-muted-foreground">{s.health.note}</span>}</> },
                    { head: "Open", number: true, cell: s => count(s.health.open) },
                    { head: "New in 7 days", number: true, cell: s => count(s.health.newThisWeek) },
                    { head: "By email", cell: s => `${count(s.health.byEmail)}${s.health.needYes > 0 ? `, ${count(s.health.needYes)} more need a yes` : ""}` },
                    { head: "Last brought jobs", keep: true, cell: s => when(s.lastOkAt) },
                    {
                      head: "Actions",
                      hideHead: true,
                      cell: s => (
                        <span className="flex flex-wrap gap-1">
                          <Button variant="outline" size="sm" disabled={setEnabled.isPending} aria-label={`Turn ${s.enabled ? "off" : "on"} ${s.name}`} onClick={() => setEnabled.mutate({ id: s.id, enabled: !s.enabled })}>
                            {s.enabled ? "Turn off" : "Turn on"}
                          </Button>
                          <Ask title={`Remove ${s.name}?`} text="Its jobs close at the next refresh." action="Remove source" reason="none" destructive onConfirm={() => remove.mutate({ id: s.id })}>
                            <Button variant="ghost" size="sm" aria-label={`Remove ${s.name}`}>Remove</Button>
                          </Ask>
                        </span>
                      ),
                    },
                  ]}
                />
                <Pager page={shown.page} pages={shown.pages} total={shown.total} noun={shown.total === 1 ? "source" : "sources"} onPage={next => set({ page: String(next) })} />
              </>
            ) : (
              <Empty title={named.length ? "No sources match" : "No sources yet"}>{named.length ? "Try another name or state." : "Add the first one above."}</Empty>
            )}
          </Panel>
          <p className={muted}>Turning a source off or removing it takes effect at the next refresh.</p>
        </>
      )}
    </Loaded>
  );
}

function AddSource() {
  const utils = trpc.useUtils();
  const [type, setType] = useState<JobSourceType>("greenhouse");
  const [token, setToken] = useState("");
  const [company, setCompany] = useState("");
  const add = trpc.jobSources.add.useMutation({
    onSuccess: () => {
      setToken("");
      setCompany("");
      toast.success("Source added. Its jobs come with the next refresh.");
      void utils.jobSources.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const bySearch = isSearchSource(type);
  return (
    <Panel title="Add a source">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={e => {
          e.preventDefault();
          add.mutate({ type, token, company });
        }}
      >
        <Choice label="Type" showLabel value={type} options={ADDABLE} onChange={value => setType(value as JobSourceType)} />
        {!bySearch && (
          <label className="text-[13px] font-medium text-foreground">
            Company name
            <Input value={company} onChange={e => setCompany(e.target.value)} className="mt-1.5" required />
          </label>
        )}
        <label className="text-[13px] font-medium text-foreground sm:col-span-2">
          {bySearch ? "Search" : "Board name"}
          <Input placeholder={bySearch ? "python developer jobs in Pune" : "From the careers page address"} value={token} onChange={e => setToken(e.target.value)} className="mt-1.5" required />
        </label>
        <div><Button type="submit" size="sm" disabled={add.isPending}>{add.isPending ? "Adding…" : "Add source"}</Button></div>
      </form>
    </Panel>
  );
}

const SCHEDULE = [
  ["intervalHours", "Read boards every (hours)"],
  ["searchIntervalHours", "Run searches every (hours)"],
  ["searchMonthlyLimit", "JSearch requests a month"],
] as const;

function Schedule({ settings, used, refresh }: { settings: Record<(typeof SCHEDULE)[number][0], number>; used: number | null; refresh: React.ReactNode }) {
  const utils = trpc.useUtils();
  const save = trpc.jobSources.saveSettings.useMutation({
    onSuccess: () => {
      toast.success("Schedule saved.");
      void utils.jobSources.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  return (
    <Panel title="Schedule" action={refresh}>
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const value = (name: string) => Number(form.get(name));
          save.mutate({ intervalHours: value("intervalHours"), searchIntervalHours: value("searchIntervalHours"), searchMonthlyLimit: value("searchMonthlyLimit") });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {SCHEDULE.map(([name, label]) => (
            <label key={name} className="flex flex-col justify-between text-[13px] font-medium text-foreground">
              {label}
              <Input name={name} type="number" min={0} required defaultValue={settings[name]} className="mt-1.5" />
            </label>
          ))}
        </div>
        {used !== null && settings.searchMonthlyLimit > 0 && <Meter label="JSearch this month" used={used} limit={settings.searchMonthlyLimit} text={`${count(used)} of ${count(settings.searchMonthlyLimit)}`} />}
        <Button type="submit" size="sm" variant="outline" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save schedule"}</Button>
      </form>
    </Panel>
  );
}

/** What stops Hexa finishing a company's form, so the next setup question is chosen from facts. */
function Forms() {
  const { set, page } = useAddress();
  const forms = trpc.jobSources.forms.useQuery();
  const rows = forms.data ?? [];
  const shown = pageOf(rows, page, 25);
  return (
    <Panel
      flush
      title="Company forms"
      about={`Required questions nothing saved at setup answers.${rows.length ? ` ${count(rows.filter(r => !r.missing.length).length)} of ${plural(rows.length, "form")} read have none.` : ""}`}
      action={<a className={loneLink} href="/companies">Public company list</a>}
    >
      <Loaded query={forms}>
        {rows.length ? (
          <>
            <DataTable
              caption="Company forms"
              id={r => r.id}
              rows={shown.rows}
              columns={[
                { head: "Company", cell: r => <span className="font-medium">{r.company}</span> },
                { head: "Required", number: true, cell: r => count(r.required) },
                { head: "Left to the person", cell: r => (r.missing.length ? <ul className="grid gap-1">{r.missing.map(q => <li key={q}>{q}</li>)}</ul> : "None") },
                { head: "Checked", keep: true, cell: r => when(r.checkedAt) },
              ]}
            />
            <Pager page={shown.page} pages={shown.pages} total={shown.total} noun={shown.total === 1 ? "form" : "forms"} onPage={next => set({ page: String(next) })} />
          </>
        ) : (
          <Empty title="No form read yet">A few are read at each refresh.</Empty>
        )}
      </Loaded>
    </Panel>
  );
}
