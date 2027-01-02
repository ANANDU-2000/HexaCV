/** Cloud Apply: how much browser time is used, and the limits. */
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import type { CloudSettings } from "@shared/cloudApply";
import { tabLink } from "./tabs";
import { Ask } from "./ui/Ask";
import { Meter, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { Choice } from "./ui/filters";
import { count, plural } from "./ui/format";
import { Loaded } from "./ui/states";

const NUMBERS = [
  ["ownMonthlyHours", "Our browser: hours a month (about 50 are free)"],
  ["monthlyHours", "CloudBrowser: hours a month (0 = never used)"],
  ["dailyRuns", "Runs a day, everyone"],
  ["userDailyRuns", "Runs a day, one person"],
] as const;

export default function CloudApply() {
  const utils = trpc.useUtils();
  const query = trpc.cloudApply.admin.useQuery();
  const [draft, setDraft] = useState<CloudSettings | null>(null);
  const [asking, setAsking] = useState(false);
  const save = trpc.cloudApply.saveSettings.useMutation({
    onSuccess: async () => {
      setDraft(null);
      await utils.cloudApply.admin.invalidate();
      toast.success("Saved.");
    },
    onError: error => toast.error(error.message),
  });
  const data = query.data;
  const before = data?.settings;
  const settings = draft ?? before;
  const edit = (patch: Partial<CloudSettings>) => settings && setDraft({ ...settings, ...patch });
  // Who can use it, and whether anyone can, is worth a second look.
  const big = Boolean(before && settings && (before.enabled !== settings.enabled || before.who !== settings.who));

  return (
    <Loaded query={query} loading="metrics">
      {data && before && settings && (
        <>
          {!data.keySet && (
            <p className={muted}>
              {before.provider === "own" ? "No backup: the CloudBrowser key is not saved in " : "Off until the CloudBrowser key is saved in "}
              <Link href={tabLink("config")} className="font-medium text-primary underline-offset-4 hover:underline">Settings</Link>.
            </p>
          )}
          <MetricGrid>
            <Metric label="Sent" value={count(data.month.sent)} note={`${plural(data.users, "person has", "people have")} tried it`} />
            <Metric label="Handed to the person" value={count(data.month.handover)} />
            <Metric label="Failed runs" value={count(data.month.failed)} note={`Of ${count(data.month.runs)} this month`} />
            <Metric label="Cloud Apply" value={before.enabled ? "On" : "Off"} note={before.who === "admins" ? "Admins only" : "Everyone"} />
          </MetricGrid>
          <Panel title="Browser time this month">
            <div className="grid gap-5 md:grid-cols-2">
              <Meter label="Our browser" used={data.month.ownHours} limit={before.ownMonthlyHours} text={`${data.month.ownHours.toFixed(1)} of ${before.ownMonthlyHours} hours`} />
              <Meter label="CloudBrowser" used={data.month.hours} limit={before.monthlyHours} text={before.monthlyHours ? `${data.month.hours.toFixed(1)} of ${before.monthlyHours} hours` : "Never used"} />
            </div>
          </Panel>
          <Panel title="Limits">
            <form
              className="max-w-2xl space-y-5"
              onSubmit={e => {
                e.preventDefault();
                if (!draft) return;
                if (big) setAsking(true);
                else save.mutate(draft);
              }}
            >
              <label className="flex items-start justify-between gap-4 text-sm">
                <span><span className="block font-medium">Cloud Apply is on</span><span className={muted}>Off stops every new run.</span></span>
                <Switch aria-label="Cloud Apply is on" checked={settings.enabled} onCheckedChange={enabled => edit({ enabled })} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                {NUMBERS.map(([key, label]) => (
                  <label key={key} className="flex flex-col justify-between text-[13px] font-medium">
                    {label}
                    <Input type="number" min={0} required className="mt-1.5" value={settings[key]} onChange={e => edit({ [key]: Number(e.target.value) })} />
                  </label>
                ))}
                <Choice label="Who can use it" showLabel value={settings.who} options={[{ value: "admins", label: "Admins only" }, { value: "everyone", label: "Everyone" }]} onChange={who => edit({ who: who as CloudSettings["who"] })} />
                <Choice label="Which browser" showLabel value={settings.provider} options={[{ value: "cloudbrowser", label: "CloudBrowser only" }, { value: "own", label: "Ours first, CloudBrowser as backup" }]} onChange={provider => edit({ provider: provider as CloudSettings["provider"] })} />
                <label className="text-[13px] font-medium">
                  Trial ends
                  <Input type="date" className="mt-1.5" value={settings.trialEndsAt} onChange={e => edit({ trialEndsAt: e.target.value })} />
                </label>
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={!draft || save.isPending}>{save.isPending ? "Saving…" : "Save limits"}</Button>
                {draft && <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>Undo changes</Button>}
              </div>
            </form>
            <Ask
              open={asking}
              onOpenChange={setAsking}
              reason="none"
              title="Change who can use Cloud Apply?"
              text={settings.enabled ? `It will be on for ${settings.who === "admins" ? "admins only" : "everyone"}.` : "It will be off for everyone."}
              action="Save"
              onConfirm={() => save.mutate(settings)}
            />
          </Panel>
        </>
      )}
    </Loaded>
  );
}
