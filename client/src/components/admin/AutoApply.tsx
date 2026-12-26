/** Limits and switches for Auto Apply, and the emails that went wrong. */
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import type { AutomationSettings } from "@shared/automation";
import { Card, muted, Stat, State, when } from "./parts";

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

/** Who and what, without the address, the message or the CV. */
function Rows({ rows, empty }: { rows: { id: string; userId: string; company: string; title: string; note: string }[]; empty: string }) {
  if (!rows.length) return <p className={muted}>{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {rows.map(row => (
        <li key={row.id} className="py-2 text-sm">
          <p className="break-words font-semibold">
            {row.title} · {row.company}
          </p>
          <p className={muted}>{row.note}</p>
          <p className="break-all text-xs text-muted-foreground">User {row.userId}</p>
        </li>
      ))}
    </ul>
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
  const set = (patch: Partial<AutomationSettings>) => settings && setEdited({ ...settings, ...patch });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (settings) save.mutate(settings);
  };

  return (
    <State query={query}>
      {data && settings && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Waiting" value={data.counts.scheduled} />
            <Stat label="Sent" value={data.counts.sent} />
            <Stat label="Failed" value={data.counts.failed} />
            <Stat label="Unconfirmed" value={data.counts.check} />
          </div>

          <Card title="Settings">
            <form onSubmit={submit} className="space-y-4">
              {SWITCHES.map(([key, label, help]) => (
                <label key={key} className="flex items-start justify-between gap-4 text-sm">
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className={muted}>{help}</span>
                  </span>
                  <Switch checked={settings[key]} onCheckedChange={value => set({ [key]: value })} />
                </label>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                {NUMBERS.map(([key, label, min, max]) => (
                  <label key={key} className="text-xs font-semibold">
                    {label}
                    <Input
                      type="number"
                      min={min}
                      max={max}
                      required
                      value={settings[key]}
                      onChange={e => set({ [key]: Number(e.target.value) })}
                      className="mt-1 min-h-11"
                    />
                  </label>
                ))}
              </div>
              <label className="block text-xs font-semibold">
                Extra direction for the email writer
                <Textarea
                  rows={3}
                  maxLength={600}
                  value={settings.emailInstructions}
                  onChange={e => set({ emailInstructions: e.target.value })}
                  className="mt-1 font-normal"
                />
              </label>
              <p className={muted}>The AI model is set on the AI cost tab, and job sources on Jobs and sources.</p>
              <Button type="submit" className="min-h-11" disabled={!edited || save.isPending}>
                {save.isPending ? "Saving…" : "Save"}
              </Button>
            </form>
          </Card>

          <Card title="Latest emails">
            <Rows
              empty="No emails yet."
              rows={data.emails.map(e => ({ ...e, note: `${e.status}${e.test ? " (test)" : ""} · ${when(e.at)}` }))}
            />
          </Card>

          <Card title="Latest applications">
            <Rows
              empty="No applications yet."
              rows={data.applications.map(a => ({ ...a, note: `${a.status} · ${when(a.createdAt)}` }))}
            />
          </Card>

          <Card title="Failed and unconfirmed">
            {data.problems.length ? (
              <ul className="divide-y divide-border">
                {data.problems.map(item => (
                  <li key={item.id} className="py-2 text-sm">
                    <p className="font-semibold">{item.company}</p>
                    <p className={muted}>
                      {item.status} · {when(item.updatedAt)} · {item.error}
                    </p>
                    <p className="break-all text-xs text-muted-foreground">User {item.userId}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={muted}>Nothing to look at.</p>
            )}
          </Card>
        </>
      )}
    </State>
  );
}
