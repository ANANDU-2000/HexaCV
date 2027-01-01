/** Where listings come from, and the listings themselves. */
import { useState } from "react";
import { toast } from "sonner";
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/shared/ui/badge";
import { Confirm } from "@/shared/ui/confirm";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { isSearchSource, type JobSourceType } from "@shared/jobs";
import { Block, muted, Stat, State, Stats, Table, when } from "./parts";

const STATE = {
  failing: { label: "Failing", variant: "danger" },
  check: { label: "Check", variant: "warning" },
  ok: { label: "OK", variant: "success" },
  off: { label: "Off", variant: "neutral" },
} as const;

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

function LatestJobs() {
  const latest = trpc.jobSources.latest.useQuery();
  return (
    <State query={latest}>
      {latest.data && (
        <Block title="Latest jobs">
          <p className="mb-3 text-sm text-muted-foreground">
            {latest.data.newToday.toLocaleString("en-IN")} new in the last 24 hours. The newest {latest.data.jobs.length} are listed.
          </p>
          <Table
            caption="Latest jobs"
            head={["Job", "Company", "Place", "Apply", "Found"]}
            rows={latest.data.jobs.map(job => ({
              id: job.id,
              cells: [
                <a className="underline" href={`/jobs/${job.id}`}>{job.title}</a>,
                job.company,
                job.location,
                job.byEmail ? "By email" : "Company site",
                when(job.firstSeenAt),
              ],
            }))}
          />
        </Block>
      )}
    </State>
  );
}

function Sources() {
  const utils = trpc.useUtils();
  const list = trpc.jobSources.list.useQuery();
  const done = () => utils.jobSources.list.invalidate();
  const options = {
    onSuccess: done,
    onError: (e: { message: string }) => toast.error(e.message),
  };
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
      toast.success(
        `${r.open} open jobs. ${r.added} new, ${r.closed} closed, ${r.failed} sources failed.`
      );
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
        <Block
          title="Sources"
          action={
            <Button
              className="h-11"
              onClick={() => refresh.mutate()}
              disabled={refresh.isPending}
            >
              {refresh.isPending ? "Refreshing…" : "Refresh now"}
            </Button>
          }
        >
          <Stats>
            <Stat
              label="Open jobs"
              value={list.data.openJobs.toLocaleString("en-IN")}
              note={`Last refresh: ${when(list.data.updatedAt)}`}
            />
            <Stat
              label="JSearch requests this month"
              value={
                list.data.searchConfigured
                  ? list.data.searchRequestsThisMonth
                  : "Off"
              }
              note={
                list.data.searchConfigured
                  ? `Of ${list.data.settings.searchMonthlyLimit}`
                  : "No API key"
              }
            />
            <Stat
              label="Sources working"
              value={
                list.data.sources.filter(s => s.health.state === "ok").length
              }
              note={`Of ${list.data.sources.length}`}
            />
            <Stat
              label="Sources failing"
              value={
                list.data.sources.filter(s => s.health.state === "failing")
                  .length
              }
              note={`${list.data.sources.filter(s => s.health.state === "check").length} more to check`}
            />
          </Stats>
          <h3 className="mt-8 font-semibold">Schedule</h3>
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
              <label
                key={name}
                className="flex flex-col gap-1.5 text-sm font-medium"
              >
                {label}
                <Input
                  name={name}
                  type="number"
                  min={0}
                  defaultValue={list.data.settings[name]}
                  className="h-11 w-44"
                />
              </label>
            ))}
            <Button
              type="submit"
              variant="outline"
              className="h-11"
              disabled={saveSettings.isPending}
            >
              Save schedule
            </Button>
          </form>
          <h3 className="mt-8 font-semibold">Add a source</h3>
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              add.mutate({ type, token, company });
            }}
          >
            <select
              aria-label="Source type"
              className={selectClass}
              value={type}
              onChange={e => setType(e.target.value as JobSourceType)}
            >
              <option value="greenhouse">Greenhouse board</option>
              <option value="lever">Lever board</option>
              <option value="ashby">Ashby board</option>
              <option value="smartrecruiters">SmartRecruiters board</option>
              <option value="successfactors">SuccessFactors site</option>
              <option value="phenom">Phenom site</option>
              <option value="workable">Workable board</option>
              <option value="jsearch">JSearch query</option>
              <option value="adzuna">Adzuna search</option>
              <option value="jooble">Jooble search</option>
            </select>
            <Input
              aria-label={isSearchSource(type) ? "Search query" : "Board name"}
              placeholder={
                isSearchSource(type)
                  ? "python developer jobs in Pune"
                  : "Board name from the careers URL"
              }
              value={token}
              onChange={e => setToken(e.target.value)}
              className="h-11 w-full sm:w-72"
              required
            />
            {!isSearchSource(type) && (
              <Input
                aria-label="Company name"
                placeholder="Company name"
                value={company}
                onChange={e => setCompany(e.target.value)}
                className="h-11 w-full sm:w-52"
                required
              />
            )}
            <Button type="submit" className="h-11" disabled={add.isPending}>
              Add source
            </Button>
          </form>
          <h3 className="mb-3 mt-8 font-semibold">All sources</h3>
          <Table
            caption="Job sources"
            head={[
              "Source",
              "State",
              "Open",
              "New in 7 days",
              "By email",
              "Last brought jobs",
              "",
            ]}
            rows={list.data.sources.map(source => {
              const name =
                source.company ||
                (isSearchSource(source.type)
                  ? source.token
                  : TYPE_LABEL[source.type]);
              return {
                id: source.id,
                cells: [
                  <>
                    <span className="block">{name}</span>
                    <span className="block font-normal text-muted-foreground">
                      {TYPE_LABEL[source.type]}
                    </span>
                  </>,
                  <>
                    <Badge variant={STATE[source.health.state].variant}>
                      {STATE[source.health.state].label}
                    </Badge>
                    {source.health.note && (
                      <span className="mt-1 block text-muted-foreground">
                        {source.health.note}
                      </span>
                    )}
                  </>,
                  source.health.open,
                  source.health.newThisWeek,
                  `${source.health.byEmail}${source.health.needYes > 0 ? `, ${source.health.needYes} more need a yes` : ""}`,
                  when(source.lastOkAt),
                  <span className="flex gap-1">
                    <Button
                      variant="outline"
                      className="h-11"
                      aria-label={`Turn ${source.enabled ? "off" : "on"} ${name}`}
                      onClick={() =>
                        setEnabled.mutate({
                          id: source.id,
                          enabled: !source.enabled,
                        })
                      }
                    >
                      {source.enabled ? "Turn off" : "Turn on"}
                    </Button>
                    <Confirm
                      title={`Remove ${name}?`}
                      text="Its jobs close at the next refresh."
                      action="Remove source"
                      onConfirm={() => remove.mutate({ id: source.id })}
                    >
                      <Button
                        variant="ghost"
                        className="h-11"
                        aria-label={`Remove ${name}`}
                      >
                        Remove
                      </Button>
                    </Confirm>
                  </span>,
                ],
              };
            })}
          />
          <p className={`${muted} mt-2`}>
            Turning a source off or removing it takes effect at the next
            refresh.
          </p>
        </Block>
      )}
    </State>
  );
}

/** What stops Hexa finishing a company's form, so the next setup question is chosen from facts. */
function Forms() {
  const forms = trpc.jobSources.forms.useQuery();
  const rows = forms.data ?? [];
  return (
    <Block title="Company forms">
      <p className="mb-3 text-sm text-muted-foreground">
        Required questions nothing saved at setup answers. {rows.length ? `${rows.filter(r => !r.missing.length).length} of ${rows.length} forms read have none.` : ""}{" "}
        <a className="text-primary underline" href="/companies">See the public company list</a>
      </p>
      <State query={forms} empty={!rows.length && "No form read yet. A few are read at each refresh."}>
        <Table
          caption="Company forms"
          head={["Company", "Required", "Left to the person", "Checked"]}
          rows={rows.map(r => ({ id: r.id, cells: [r.company, r.required, r.missing.length ? <ul className="grid gap-1">{r.missing.map(q => <li key={q}>{q}</li>)}</ul> : "None", when(r.checkedAt)] }))}
        />
      </State>
    </Block>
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
      toast.success(
        input.removed ? "Listing removed from search." : "Listing restored."
      );
      void utils.admin.listings.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const data = query.data;
  return (
    <Block title="Listings">
      <form
        className="mb-3 flex flex-wrap gap-2"
        onSubmit={e => {
          e.preventDefault();
          setQ(text.trim());
          setPage(1);
        }}
      >
        <Input
          aria-label="Search listings"
          placeholder="Title, company or city"
          value={text}
          onChange={e => setText(e.target.value)}
          className="h-11 w-full sm:w-72"
        />
        <Button type="submit" variant="outline" className="h-11">
          Search
        </Button>
      </form>
      <State query={query} empty={data?.total === 0 && "No listings match."}>
        <Table
          caption="Listings"
          head={["Job", "Company", "Place", "Source", "State", ""]}
          rows={(data?.jobs ?? []).map(job => ({
            id: job.id,
            cells: [
              <a
                href={job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                {job.title}
              </a>,
              job.company,
              job.location,
              job.source,
              job.removed ? (
                <Badge variant="danger">Removed</Badge>
              ) : job.duplicate ? (
                <Badge variant="neutral">Hidden duplicate</Badge>
              ) : (
                <Badge variant="success">Shown</Badge>
              ),
              <Button
                variant="outline"
                className="h-11"
                aria-label={`${job.removed ? "Restore" : "Remove"} ${job.title} at ${job.company}`}
                disabled={setRemoved.isPending}
                onClick={() =>
                  setRemoved.mutate({ id: job.id, removed: !job.removed })
                }
              >
                {job.removed ? "Restore" : "Remove"}
              </Button>,
            ],
          }))}
        />
        {data && data.pages > 1 && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              className="h-11"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span className={muted}>
              Page {page} of {data.pages}
            </span>
            <Button
              variant="outline"
              className="h-11"
              disabled={page >= data.pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </State>
    </Block>
  );
}

export default function Jobs() {
  return (
    <div>
      <Sources />
      <Forms />
      <LatestJobs />
      <Listings />
    </div>
  );
}
