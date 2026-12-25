/** Admin: which boards and searches feed the job list, and how they're doing. */
import { selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { JobSourceType } from "@shared/jobs";
import { useState } from "react";
import { toast } from "sonner";

const TYPE_LABEL = { greenhouse: "Greenhouse", lever: "Lever", jsearch: "JSearch" };
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never");

export default function AdminJobSources() {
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
      done();
    },
  });
  const refresh = trpc.jobSources.refresh.useMutation({
    ...options,
    onSuccess: r => {
      toast.success(`${r.open} open jobs. ${r.added} new, ${r.closed} closed, ${r.failed} sources failed.`);
      done();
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
      done();
    },
  });

  if (list.isLoading) return <p className="p-4 text-sm">Loading job sources…</p>;
  if (!list.data) return <p className="p-4 text-sm">{list.error?.message ?? "Job sources didn't load."}</p>;
  const { sources, settings, searchConfigured, searchRequestsThisMonth, openJobs, updatedAt } = list.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <p className="text-sm">
          <strong>{openJobs.toLocaleString("en-IN")}</strong> open jobs · last refresh {when(updatedAt)} · JSearch{" "}
          {searchConfigured ? `${searchRequestsThisMonth} of ${settings.searchMonthlyLimit} requests this month` : "off (no API key)"}
        </p>
        <Button onClick={() => refresh.mutate()} disabled={refresh.isPending}>
          {refresh.isPending ? "Refreshing…" : "Refresh now"}
        </Button>
      </div>

      <form
        className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4"
        onSubmit={e => {
          e.preventDefault();
          const value = (name: string) => Number(new FormData(e.currentTarget).get(name));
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
          <label key={name} className="flex flex-col text-xs font-semibold">
            {label}
            <Input name={name} type="number" min={0} defaultValue={settings[name]} className="mt-1 w-44" />
          </label>
        ))}
        <Button type="submit" variant="outline" disabled={saveSettings.isPending}>
          Save schedule
        </Button>
      </form>

      <form
        className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4"
        onSubmit={e => {
          e.preventDefault();
          add.mutate({ type, token, company });
        }}
      >
        <select aria-label="Source type" className={selectClass} value={type} onChange={e => setType(e.target.value as JobSourceType)}>
          <option value="greenhouse">Greenhouse board</option>
          <option value="lever">Lever board</option>
          <option value="jsearch">JSearch query</option>
        </select>
        <Input
          aria-label={type === "jsearch" ? "Search query" : "Board name"}
          placeholder={type === "jsearch" ? "python developer jobs in Pune" : "Board name from the careers URL"}
          value={token}
          onChange={e => setToken(e.target.value)}
          className="w-72"
          required
        />
        {type !== "jsearch" && (
          <Input aria-label="Company name" placeholder="Company name" value={company} onChange={e => setCompany(e.target.value)} className="w-52" required />
        )}
        <Button type="submit" disabled={add.isPending}>
          Add source
        </Button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-600">
            <tr>
              {["Source", "Type", "Jobs", "Last run", "Status", ""].map(h => (
                <th key={h} className="p-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sources.map(source => (
              <tr key={source.id} className="border-b border-slate-100 align-top">
                <td className="p-3 font-medium">{source.company || source.token}</td>
                <td className="p-3">{TYPE_LABEL[source.type]}</td>
                <td className="p-3">{source.jobCount}</td>
                <td className="p-3">{when(source.lastRunAt)}</td>
                <td className="p-3">
                  {source.enabled ? (source.lastStatus ?? "waiting") : "off"}
                  {source.lastError && <span className="block text-xs text-red-700">{source.lastError}</span>}
                </td>
                <td className="whitespace-nowrap p-3 text-right">
                  <Button variant="ghost" size="sm" onClick={() => setEnabled.mutate({ id: source.id, enabled: !source.enabled })}>
                    {source.enabled ? "Turn off" : "Turn on"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (window.confirm(`Remove ${source.company || source.token}? Its jobs are closed at the next refresh.`)) {
                        remove.mutate({ id: source.id });
                      }
                    }}
                  >
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-600">Turning a source off or removing it takes effect at the next refresh.</p>
    </div>
  );
}
