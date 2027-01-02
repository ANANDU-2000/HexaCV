/** Cloud apply: how much browser time is used, and the limits. */
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { useState } from "react";
import { toast } from "sonner";
import type { CloudSettings } from "@shared/cloudApply";
import { selectClass } from "@/components/jobs/parts";
import { Block, muted, Stat, Stats } from "./parts";

const NUMBERS = [
  ["ownMonthlyHours", "Our browser: hours a month (about 50 are free)"],
  ["monthlyHours", "CloudBrowser: hours a month (0 = never used)"],
  ["dailyRuns", "Runs a day, everyone"],
  ["userDailyRuns", "Runs a day, one person"],
] as const;

export default function CloudApplyAdmin() {
  const utils = trpc.useUtils();
  const query = trpc.cloudApply.admin.useQuery();
  const [draft, setDraft] = useState<CloudSettings | null>(null);
  const save = trpc.cloudApply.saveSettings.useMutation({
    onSuccess: async () => {
      setDraft(null);
      await utils.cloudApply.admin.invalidate();
      toast.success("Saved.");
    },
    onError: error => toast.error(error.message),
  });
  if (!query.data) return null;
  const { month, keySet } = query.data;
  const settings = draft ?? query.data.settings;
  const edit = (patch: Partial<CloudSettings>) => setDraft({ ...settings, ...patch });

  return (
    <Block title="Cloud apply">
      {!keySet && (
        <p className={muted}>
          {settings.provider === "own" ? "No backup: the CloudBrowser key is not saved in Config & Keys." : "Off until the CloudBrowser key is saved in Config & Keys."}
        </p>
      )}
      <Stats>
        <Stat label="Our browser, hours this month" value={`${month.ownHours.toFixed(1)} of ${settings.ownMonthlyHours}`} />
        <Stat label="CloudBrowser, hours this month" value={`${month.hours.toFixed(1)} of ${settings.monthlyHours}`} />
        <Stat label="Sent" value={month.sent} note={`${query.data.users} people have tried it`} />
        <Stat label="Handed to the person" value={month.handover} />
        <Stat label="Failed runs" value={`${month.failed} of ${month.runs}`} />
      </Stats>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {NUMBERS.map(([key, label]) => (
          <label key={key} className="text-xs font-medium text-muted-foreground">
            {label}
            <Input type="number" min={0} className="mt-1 h-10" value={settings[key]} onChange={e => edit({ [key]: Number(e.target.value) })} />
          </label>
        ))}
        <label className="text-xs font-medium text-muted-foreground">
          Who can use it
          <select className={`${selectClass} mt-1 h-10 w-full`} value={settings.who} onChange={e => edit({ who: e.target.value as CloudSettings["who"] })}>
            <option value="admins">Admins only</option>
            <option value="everyone">Everyone</option>
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Which browser
          <select className={`${selectClass} mt-1 h-10 w-full`} value={settings.provider} onChange={e => edit({ provider: e.target.value as CloudSettings["provider"] })}>
            <option value="cloudbrowser">CloudBrowser only</option>
            <option value="own">Ours first, CloudBrowser as backup</option>
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Trial ends
          <Input type="date" className="mt-1 h-10" value={settings.trialEndsAt} onChange={e => edit({ trialEndsAt: e.target.value })} />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-primary" checked={settings.enabled} onChange={e => edit({ enabled: e.target.checked })} />
          Cloud apply is on
        </label>
      </div>
      <Button className="mt-4 h-11" disabled={!draft || save.isPending} onClick={() => draft && save.mutate(draft)}>
        Save limits
      </Button>
    </Block>
  );
}
