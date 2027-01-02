/** How sending went, the limits and switches, and the emails that went wrong. */
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import type { AutomationSettings } from "@shared/automation";
import { Bars } from "./charts/Chart";
import CloudApply from "./CloudApply";
import { tabLink } from "./tabs";
import { useAddress } from "./ui/address";
import { Ask } from "./ui/Ask";
import { Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { DataTable } from "./ui/DataTable";
import { Segments } from "./ui/filters";
import { count, plural, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Views } from "./ui/Views";

const SWITCHES = [
  ["enabled", "Auto Apply is on", "Turn off to stop all preparing and sending."],
  ["requirePaid", "Only with a Pro pass", "Admins can always use it."],
  ["forceSafeMode", "Test mode for everyone", "Every email goes to the person's own inbox."],
] as const;

const NUMBERS = [
  ["maxDailyLimit", "Most emails a day per person", 1, 50],
  ["maxWeeklyLimit", "Most emails a week per person", 1, 350],
  ["maxMonthlyLimit", "Most emails in 30 days per person", 1, 1000],
  ["delayMinutes", "Minutes to wait before sending", 0, 1440],
  ["maxAgeDays", "Ignore listings older than (days)", 1, 90],
] as const;

export default function AutoApply() {
  return (
    <Views
      label="Automation"
      views={[
        { id: "queue", label: "Queue", body: () => <><Sends /><Queue /></> },
        { id: "settings", label: "Settings", body: Settings },
        { id: "cloud", label: "Cloud Apply", body: CloudApply },
      ]}
    />
  );
}

const PERIODS = [{ value: "1", label: "24 hours" }, { value: "7", label: "7 days" }, { value: "30", label: "30 days" }] as const;

function Sends() {
  const { get, set } = useAddress();
  const chosen = PERIODS.find(p => p.value === get("days"))?.value ?? "7";
  const query = trpc.automation.admin.sends.useQuery({ days: Number(chosen) }, { refetchInterval: 60_000 });
  const data = query.data;
  return (
    <>
      <Segments label="Period" value={chosen} options={PERIODS} onChange={value => set({ days: value })} />
      <Loaded query={query} loading="metrics">
        {data && (
          <>
            <MetricGrid>
              <Metric label="Accepted by Gmail" value={count(data.accepted)} note={data.people ? `For ${plural(data.people, "person", "people")}` : undefined} />
              <Metric label="Failed" value={count(data.failed)} />
              <Metric label="Unsure" value={count(data.unsure)} note="Never resent by itself" />
              <Metric label="Bounced" value={count(data.bounced)} note="As people report it" />
              <Metric label="Waiting to go" value={count(data.waiting)} note="Now" />
              <Metric label="Waiting for a yes" value={count(data.asking)} note="Now" />
              <Metric label="Test emails accepted" value={count(data.test.accepted)} />
              <Metric label="Test emails failed or unsure" value={count(data.test.failed)} />
            </MetricGrid>
            {data.reasons.length > 0 && (
              <Panel title="Why emails did not go">
                <Bars label="Why emails did not go" format={count} rows={data.reasons.map(r => ({ name: r.reason, value: r.count }))} />
              </Panel>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

/** Who and what, without the address, the message or the CV. */
type Item = { id: string; userId: string; company: string; title?: string; status: string; at: Date | string; note?: string | null };

function Items({ title, about, rows, empty }: { title: string; about?: string; rows: Item[]; empty: string }) {
  return (
    <Panel flush title={title} about={about}>
      {rows.length ? (
        <DataTable
          caption={title}
          id={row => row.id}
          rows={rows}
          columns={[
            { head: "Job", cell: row => <><span className="block font-medium">{row.title ?? row.company}</span>{row.title && <span className="block text-[13px] text-muted-foreground">{row.company}</span>}</> },
            { head: "State", cell: row => <><span className="block first-letter:uppercase">{row.status}</span>{row.note && <span className="block text-[13px] text-muted-foreground">{row.note}</span>}</> },
            { head: "When", keep: true, cell: row => when(row.at) },
            { head: "Person", keep: true, cell: row => <Link href={tabLink("users", { user: row.userId })} className="text-[13px] font-medium text-primary underline-offset-4 hover:underline">Open account</Link> },
          ]}
        />
      ) : (
        <Empty title={empty} />
      )}
    </Panel>
  );
}

function Queue() {
  const query = trpc.automation.admin.get.useQuery();
  const data = query.data;
  return (
    <Loaded query={query}>
      {data && (
        <>
          <Items title="Failed and unconfirmed" empty="Nothing to look at" rows={data.problems.map(item => ({ ...item, at: item.updatedAt, note: item.error }))} />
          <Items title="Latest emails" about="The newest 30. Addresses and messages are never shown here." empty="No emails yet" rows={data.emails.map(e => ({ ...e, status: e.test ? `${e.status} (test)` : e.status }))} />
          <Items title="Latest applications" about="The newest 30." empty="No applications yet" rows={data.applications.map(a => ({ ...a, at: a.createdAt }))} />
        </>
      )}
    </Loaded>
  );
}

function Settings() {
  const utils = trpc.useUtils();
  const query = trpc.automation.admin.get.useQuery();
  const [edited, setEdited] = useState<AutomationSettings | null>(null);
  const [asking, setAsking] = useState(false);
  const save = trpc.automation.admin.save.useMutation({
    onSuccess: async () => {
      await utils.automation.admin.get.invalidate();
      setEdited(null);
      toast.success("Settings saved.");
    },
    onError: error => toast.error(error.message),
  });
  const before = query.data?.settings;
  const settings = edited ?? before;
  const set = (patch: Partial<AutomationSettings>) => settings && setEdited({ ...settings, ...patch });
  const flipped = before && settings ? SWITCHES.filter(([key]) => before[key] !== settings[key]) : [];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    if (flipped.length) setAsking(true);
    else save.mutate(settings);
  };
  return (
    <Loaded query={query}>
      {settings && (
        <Panel title="Sending rules" about="They apply to everyone's Auto Apply.">
          <form onSubmit={submit} className="max-w-2xl space-y-5">
            {SWITCHES.map(([key, label, help]) => (
              <label key={key} className="flex items-start justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">{label}</span>
                  <span className={muted}>{help}</span>
                </span>
                <Switch aria-label={label} checked={settings[key]} onCheckedChange={value => set({ [key]: value })} />
              </label>
            ))}
            <div className="grid gap-3 sm:grid-cols-2">
              {NUMBERS.map(([key, label, min, max]) => (
                <label key={key} className="text-[13px] font-medium">
                  {label}
                  <Input type="number" min={min} max={max} required value={settings[key]} onChange={e => set({ [key]: Number(e.target.value) })} className="mt-1.5" />
                </label>
              ))}
            </div>
            <label className="block text-[13px] font-medium">
              Extra direction for the email writer
              <Textarea rows={3} maxLength={600} value={settings.emailInstructions} onChange={e => set({ emailInstructions: e.target.value })} className="mt-1.5 font-normal" />
            </label>
            <p className={muted}>The AI model is set on the AI page, and job sources on Job Management.</p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={!edited || save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
              {edited && <Button type="button" size="sm" variant="ghost" onClick={() => setEdited(null)}>Undo changes</Button>}
            </div>
          </form>
          <Ask
            open={asking}
            onOpenChange={setAsking}
            reason="none"
            title="Change this for everyone?"
            text={<ul className="list-disc space-y-1 pl-4">{flipped.map(([key, label]) => <li key={key}>{label}: {settings[key] ? "on" : "off"}</li>)}</ul>}
            action="Save"
            onConfirm={() => save.mutate(settings)}
          />
        </Panel>
      )}
    </Loaded>
  );
}
