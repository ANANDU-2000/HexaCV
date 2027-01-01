/** When Auto Apply sends and how many a day, changed in two taps. */
import { onError } from "@/components/automation/ItemActions";
import { rulesOf, Stepper } from "@/components/automation/rules";
import { cn } from "@/lib/utils";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { clock, sendGap } from "@shared/automation";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

const CHOICES = [
  { label: "Morning", start: "08:00", end: "11:00" },
  { label: "Office hours", start: "09:00", end: "18:00" },
  { label: "Evening", start: "17:00", end: "21:00" },
];

export default function SchedulePanel({ data }: { data: RouterOutputs["automation"]["overview"] }) {
  const utils = trpc.useUtils();
  const { rule, settings, plan } = data;
  const most = Math.max(1, Math.min(settings.maxDailyLimit, plan.perDay ?? Infinity));
  const saved = { start: rule.startTime, end: rule.endTime, daily: Math.min(rule.dailyLimit, most) };
  const [edited, setEdited] = useState<typeof saved | null>(null);
  const now = edited ?? saved;
  const preset = CHOICES.find(c => c.start === now.start && c.end === now.end);
  const [own, setOwn] = useState(!preset);
  const set = (patch: Partial<typeof saved>) => setEdited({ ...now, ...patch });
  // More a day needs more a week, or the week would cut the days short. Shown below before saving.
  const weekly = now.daily > saved.daily ? Math.max(rule.weeklyLimit, Math.min(settings.maxWeeklyLimit, now.daily * 7)) : rule.weeklyLimit;
  const changed = !!edited && (edited.start !== saved.start || edited.end !== saved.end || edited.daily !== saved.daily);

  const save = trpc.automation.save.useMutation({
    onSuccess: async () => {
      toast.success("Saved. Waiting emails have new times.");
      await utils.automation.invalidate();
      setEdited(null);
    },
    onError,
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save.mutate({
      ...rulesOf(data, rule.resumeId),
      startTime: now.start,
      endTime: now.end,
      dailyLimit: now.daily,
      weeklyLimit: weekly,
    });
  };

  const choice = "flex min-h-14 flex-col justify-center rounded-xl border px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const look = (on: boolean) => (on ? "border-primary bg-primary-soft text-primary-dark ring-1 ring-primary" : "border-input bg-card hover:bg-muted");

  return (
    <form id="schedule" onSubmit={submit} className="scroll-mt-20 rounded-2xl border border-border bg-card p-4">
      <h2 className="type-title">When to send</h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {CHOICES.map(c => {
          const on = !own && preset === c;
          return (
            <button key={c.label} type="button" aria-pressed={on} className={cn(choice, look(on))} onClick={() => { setOwn(false); set({ start: c.start, end: c.end }); }}>
              <span className="font-semibold">{c.label}</span>
              <span className="text-[13px]">{clock(c.start)} to {clock(c.end)}</span>
            </button>
          );
        })}
        <button type="button" aria-pressed={own} className={cn(choice, look(own))} onClick={() => setOwn(true)}>
          <span className="font-semibold">My own</span>
          <span className="text-[13px]">{own ? `${clock(now.start)} to ${clock(now.end)}` : "Pick the hours"}</span>
        </button>
      </div>
      {own && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            From
            <Input type="time" step={300} className="h-11" value={now.start} onChange={e => e.target.value && set({ start: e.target.value })} required />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Until
            <Input type="time" step={300} className="h-11" value={now.end} onChange={e => e.target.value && set({ end: e.target.value })} required />
          </label>
        </div>
      )}
      <div className="mt-3">
        <Stepper label="Most emails a day" value={now.daily} max={most} onChange={daily => set({ daily })} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        At least {sendGap({ startTime: now.start, endTime: now.end }, now.daily)} minutes apart, up to {weekly} a week, only when a job fits you.
        {plan.warm < now.daily && <> Your Gmail is new to this, so Hexa starts with {plan.warm} a day and builds up to 20.</>}
        {plan.perDay !== null && now.daily >= plan.perDay && (
          <> Your pass allows {plan.perDay} a day. <Link href="/pricing" className="underline">See passes</Link></>
        )}
      </p>
      {changed && (
        <div className="mt-3 flex gap-2">
          <Button type="submit" className="h-11 flex-1" loading={save.isPending}>Save</Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => { setEdited(null); setOwn(!CHOICES.some(c => c.start === saved.start && c.end === saved.end)); }}>Undo</Button>
        </div>
      )}
    </form>
  );
}
