/** How sending went, the limits and switches, and the emails that went wrong. */
import CloudApplyAdmin from "./CloudApply";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { selectClass } from "@/components/jobs/parts";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import type { AutomationSettings } from "@shared/automation";
import { Block, muted, Stat, State, Stats, Table, when } from "./parts";

const SWITCHES = [
  [
    "enabled",
    "Auto Apply is on",
    "Turn off to stop all preparing and sending.",
  ],
  ["requirePaid", "Only with a Pro pass", "Admins can always use it."],
  [
    "forceSafeMode",
    "Test mode for everyone",
    "Every email goes to the person's own inbox.",
  ],
] as const;

const NUMBERS = [
  ["maxDailyLimit", "Most emails a day per person", 1, 50],
  ["maxWeeklyLimit", "Most emails a week per person", 1, 350],
  ["maxMonthlyLimit", "Most emails in 30 days per person", 1, 1000],
  ["delayMinutes", "Minutes to wait before sending", 0, 1440],
  ["maxAgeDays", "Ignore listings older than (days)", 1, 90],
] as const;

/** Who and what, without the address, the message or the CV. */
type Item = {
  id: string;
  userId: string;
  company: string;
  title?: string;
  status: string;
  at: Date | string;
  note?: string | null;
};
function Items({
  caption,
  rows,
  empty,
}: {
  caption: string;
  rows: Item[];
  empty: string;
}) {
  if (!rows.length) return <p className={muted}>{empty}</p>;
  return (
    <Table
      caption={caption}
      head={["Job", "State", "When", "User"]}
      rows={rows.map(row => ({
        id: row.id,
        cells: [
          <>
            {row.title && <span className="block">{row.title}</span>}
            <span
              className={
                row.title ? "block font-normal text-muted-foreground" : "block"
              }
            >
              {row.company}
            </span>
          </>,
          <>
            <span className="block first-letter:uppercase">{row.status}</span>
            {row.note && (
              <span className="block text-muted-foreground">{row.note}</span>
            )}
          </>,
          when(row.at),
          <span className="text-muted-foreground">{row.userId}</span>,
        ],
      }))}
    />
  );
}

function Sends() {
  const [days, setDays] = useState(7);
  const query = trpc.automation.admin.sends.useQuery(
    { days },
    { refetchInterval: 60_000 }
  );
  const data = query.data;
  return (
    <Block
      title="Sends"
      action={
        <label className="flex items-center gap-2 text-sm font-medium">
          Period
          <select
            className={selectClass}
            value={days}
            onChange={e => setDays(Number(e.target.value))}
          >
            <option value={1}>24 hours</option>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
          </select>
        </label>
      }
    >
      <State query={query}>
        {data && (
          <div className="space-y-3">
            <Stats>
              <Stat
                label="Accepted by Gmail"
                value={data.accepted}
                note={`For ${data.people} ${data.people === 1 ? "person" : "people"}`}
              />
              <Stat label="Failed" value={data.failed} />
              <Stat
                label="Unsure"
                value={data.unsure}
                note="Never resent by itself"
              />
              <Stat
                label="Bounced"
                value={data.bounced}
                note="As people report it"
              />
            </Stats>
            <p className={muted}>
              Now: {data.waiting} waiting to go, {data.asking} waiting for a
              yes. Test emails in this period: {data.test.accepted} accepted,{" "}
              {data.test.failed} failed or unsure.
            </p>
            {data.reasons.length > 0 && (
              <div>
                <h3 className="font-semibold">Why emails did not go</h3>
                <ul className="divide-y divide-border">
                  {data.reasons.map(r => (
                    <li
                      key={r.reason}
                      className="flex justify-between gap-3 py-2 text-sm"
                    >
                      <span className="min-w-0 break-words">{r.reason}</span>
                      <span className="tabular-nums">{r.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </State>
    </Block>
  );
}

export default function AutoApply() {
  const utils = trpc.useUtils();
  const query = trpc.automation.admin.get.useQuery();
  const [edited, setEdited] = useState<AutomationSettings | null>(null);
  const save = trpc.automation.admin.save.useMutation({
    onSuccess: async () => {
      await utils.automation.admin.get.invalidate();
      setEdited(null);
      toast.success("Settings saved.");
    },
    onError: error => toast.error(error.message),
  });

  const data = query.data;
  const settings = edited ?? data?.settings;
  const set = (patch: Partial<AutomationSettings>) =>
    settings && setEdited({ ...settings, ...patch });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (settings) save.mutate(settings);
  };

  return (
    <State query={query}>
      {data && settings && (
        <>
          <Sends />
          <CloudApplyAdmin />

          <Block title="Settings">
            <form onSubmit={submit} className="max-w-2xl space-y-5">
              {SWITCHES.map(([key, label, help]) => (
                <label
                  key={key}
                  className="flex items-start justify-between gap-4 text-sm"
                >
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className={muted}>{help}</span>
                  </span>
                  <Switch
                    aria-label={label}
                    checked={settings[key]}
                    onCheckedChange={value => set({ [key]: value })}
                  />
                </label>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                {NUMBERS.map(([key, label, min, max]) => (
                  <label key={key} className="text-sm font-medium">
                    {label}
                    <Input
                      type="number"
                      min={min}
                      max={max}
                      required
                      value={settings[key]}
                      onChange={e => set({ [key]: Number(e.target.value) })}
                      className="mt-1 h-11"
                    />
                  </label>
                ))}
              </div>
              <label className="block text-sm font-medium">
                Extra direction for the email writer
                <Textarea
                  rows={3}
                  maxLength={600}
                  value={settings.emailInstructions}
                  onChange={e => set({ emailInstructions: e.target.value })}
                  className="mt-1 font-normal"
                />
              </label>
              <p className={muted}>
                The AI model is set on the AI cost page, and job sources on Jobs
                and sources.
              </p>
              <Button
                type="submit"
                className="h-11"
                disabled={!edited || save.isPending}
              >
                {save.isPending ? "Saving…" : "Save"}
              </Button>
            </form>
          </Block>

          <Block title="Latest emails">
            <Items
              caption="Latest emails"
              empty="No emails yet."
              rows={data.emails.map(e => ({
                ...e,
                status: e.test ? `${e.status} (test)` : e.status,
              }))}
            />
          </Block>

          <Block title="Latest applications">
            <Items
              caption="Latest applications"
              empty="No applications yet."
              rows={data.applications.map(a => ({ ...a, at: a.createdAt }))}
            />
          </Block>

          <Block title="Failed and unconfirmed">
            <Items
              caption="Failed and unconfirmed"
              empty="Nothing to look at."
              rows={data.problems.map(item => ({
                ...item,
                at: item.updatedAt,
                note: item.error,
              }))}
            />
          </Block>
        </>
      )}
    </State>
  );
}
