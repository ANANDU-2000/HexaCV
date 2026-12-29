/** Auto Apply: setting it up, then its settings and every email. */
import { useAuth } from "@/_core/hooks/useAuth";
import ItemActions, { onError } from "@/components/automation/ItemActions";
import Setup, { rulesOf, Stepper } from "@/components/automation/Setup";
import { previewCvPdf } from "@/lib/pdfExport";
import { queueGroups } from "@/lib/queue";
import { resumeSections } from "@shared/applications";
import Page, { hint, panel } from "@/components/career/Page";
import { Chip, selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Switch } from "@/shared/ui/switch";
import { QUEUE_LABEL, type QueueItem, type SendRules } from "@shared/automation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Link, useLocation, useSearch } from "wouter";

const moment = (iso: string, timezone: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: timezone });

const ZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York"];

export default function AutoApply() {
  return (
    <Page title="Auto Apply" intro="HexaCV writes a CV and email for each suitable job and sends it from your Gmail, on your schedule.">
      <Controls />
    </Page>
  );
}

function Controls() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const overview = trpc.automation.overview.useQuery(undefined, { enabled: !!user, refetchInterval: 60_000 });
  const resumes = trpc.resume.list.useQuery(undefined, { enabled: !!user });
  const [edited, setEdited] = useState<SendRules | null>(null);
  const refresh = () => utils.automation.overview.invalidate();

  const connect = trpc.gmail.connect.useMutation({ onSuccess: r => window.location.assign(r.url), onError });
  const disconnect = trpc.gmail.disconnect.useMutation({ onSuccess: refresh, onError });
  const finish = trpc.gmail.finish.useMutation({
    onSuccess: () => {
      toast.success("Gmail connected.");
      void refresh();
    },
    onError,
  });
  const save = trpc.automation.save.useMutation({ onError });
  const pause = trpc.automation.pause.useMutation({ onSuccess: refresh, onError });
  const resume = trpc.automation.resume.useMutation({ onSuccess: refresh, onError });
  const stop = trpc.automation.stop.useMutation({
    onSuccess: r => {
      toast.success(`Stopped. ${r.cancelled} waiting ${r.cancelled === 1 ? "email" : "emails"} cancelled.`);
      void refresh();
    },
    onError,
  });

  // Google sends the person back here with a one-time ticket.
  const search = useSearch();
  const [, navigate] = useLocation();
  const handled = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(search);
    const ticket = params.get("ticket");
    const result = params.get("gmail");
    if (!user || handled.current || (!ticket && !result)) return;
    handled.current = true;
    if (ticket) finish.mutate({ ticket });
    else toast.error(result === "cancelled" ? "Gmail wasn't connected." : "Gmail couldn't be connected. Try again.");
    navigate("/auto-apply", { replace: true });
  }, [user, search]); // eslint-disable-line react-hooks/exhaustive-deps

  if (overview.isLoading) return <Skeleton className="h-64 rounded-xl" />;
  if (!overview.data) return <p className="text-sm">{overview.error?.message}</p>;

  const data = overview.data;
  const { rule, settings, gmail } = data;
  // While it is off, the page is the setup, with what was sent before underneath.
  if (rule.status === "off") {
    return (
      <>
        <Setup data={data} />
        <Emails title="Emails" items={data.items} timezone={rule.timezone} />
      </>
    );
  }
  const rules: SendRules = edited ?? rulesOf(data, rule.resumeId || resumes.data?.[0]?.id || "");
  const set = (patch: Partial<SendRules>) => setEdited({ ...rules, ...patch });
  const chosen = resumes.data?.find(cv => cv.id === rules.resumeId);
  const test = rules.safeMode || settings.forceSafeMode;
  const connected = gmail.status === "connected";
  const zones = Array.from(new Set([rules.timezone, Intl.DateTimeFormat().resolvedOptions().timeZone, ...ZONES]));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const saved = await save.mutateAsync(rules);
      toast.success(saved.needsActivation ? "Saved. Activate again to send to employers." : "Saved.");
      await refresh();
      setEdited(null);
    } catch {
      await refresh(); // the error is already on screen
    }
  };

  const label = "flex flex-col gap-1 text-sm font-medium";
  const queue = queueGroups(data.items);

  const gmailPanel = (
      <section className={panel}>
        <h2 className="font-display text-lg">Gmail</h2>
        {connected ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">Sending as {gmail.email}</p>
            <Button variant="outline" className="h-11" disabled={disconnect.isPending} onClick={() => disconnect.mutate()}>
              Disconnect
            </Button>
          </div>
        ) : (
          <>
            <p className={hint}>
              {gmail.status === "expired"
                ? "Google ended the access. Connect again to carry on."
                : "HexaCV asks only to send email. It cannot read your inbox."}
            </p>
            {gmail.available ? (
              <Button className="mt-3 h-11" disabled={connect.isPending} onClick={() => connect.mutate()}>
                Connect Gmail
              </Button>
            ) : (
              <p className="mt-2 text-sm">Gmail sending isn't set up on this server yet.</p>
            )}
          </>
        )}
      </section>
  );

  return (
    <>
      <section className={panel} aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl">{rule.status === "active" ? "Agent on" : "Paused"}</h2>
            <p className={hint}>
              {test ? "Test mode: every email goes to your own inbox." : "Emails go to the addresses employers give for applications."}
            </p>
            <p className={hint}>
              Sent {data.used.today} today, {data.used.month} of {Math.min(rule.monthlyLimit, settings.maxMonthlyLimit)} in the last 30 days.
              {data.aiSpent ? " AI budget used up." : " AI budget within limit."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {rule.status === "active" ? (
              <Button variant="outline" className="h-11" disabled={pause.isPending} onClick={() => pause.mutate()}>
                Pause
              </Button>
            ) : (
              <Button className="h-11" disabled={resume.isPending} onClick={() => resume.mutate()}>
                Resume
              </Button>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="h-11 text-destructive">Stop all</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Stop Auto Apply?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Every email still waiting is cancelled and won't be queued again. Sent emails can't be recalled.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction onClick={() => stop.mutate()}>Stop all</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        {rule.note && <p className="mt-3 rounded-lg border border-border bg-muted px-3 py-2 text-sm">{rule.note}</p>}
        {!data.allowed && (
          <Button asChild className="mt-3 h-11">
            <Link href="/pricing">Get the Pro pass</Link>
          </Button>
        )}
      </section>

      {!connected && gmailPanel}

      <Emails title="Needs your approval" items={queue.needsYou} timezone={rule.timezone} />
      <Emails title="Waiting to go" items={queue.waiting} timezone={rule.timezone} />
      {!queue.needsYou.length && !queue.waiting.length && (
        <p className={`${panel} ${hint}`}>Nothing needs your approval, and no email is waiting to go.</p>
      )}

      {connected && gmailPanel}

      <details className={panel}>
        <summary className="cursor-pointer">
          <h2 className="inline font-display text-lg">Your rules</h2>
          <span className={`block ${hint}`}>
            Up to {rules.dailyLimit} a day, {rules.startTime} to {rules.endTime}{test ? ", test mode" : ""}{edited ? ". Not saved yet" : ""}
          </span>
        </summary>
      <form onSubmit={submit} className="mt-3">
        <p className={hint}>
          Jobs come from your <Link href="/profile" className="underline">career profile</Link>: roles, cities, experience and
          companies to skip.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>
            CV to start from
            <select className={selectClass} value={rules.resumeId} onChange={e => set({ resumeId: e.target.value })} required>
              {!resumes.data?.length && <option value="">No CV yet</option>}
              {resumes.data?.map(cv => (
                <option key={cv.id} value={cv.id}>{cv.title}</option>
              ))}
            </select>
            {resumes.data && !resumes.data.length && (
              <Link href="/cv" className="text-sm font-normal underline">Add your CV first</Link>
            )}
          </label>
          <div className="sm:col-span-2">
            <Button
              type="button"
              variant="link"
              className="h-11 px-0 underline"
              disabled={!chosen}
              onClick={() =>
                chosen &&
                previewCvPdf(resumeSections(chosen.content)).catch(error =>
                  toast.error(error instanceof Error ? error.message : "Couldn't make the PDF.")
                )
              }
            >
              Preview the PDF your emails will attach
            </Button>
          </div>
          <div className="sm:col-span-2">
            <Stepper label="Daily limit" value={rules.dailyLimit} max={settings.maxDailyLimit} onChange={dailyLimit => set({ dailyLimit })} />
            <Stepper label="Monthly limit" step={10} value={rules.monthlyLimit} max={settings.maxMonthlyLimit} onChange={monthlyLimit => set({ monthlyLimit })} />
          </div>
          <label className={`${label} sm:col-span-2`}>
            Most emails a week
            <Input
              type="number"
              className="h-11"
              min={1}
              max={settings.maxWeeklyLimit}
              value={rules.weeklyLimit}
              onChange={e => set({ weeklyLimit: Number(e.target.value) })}
            />
          </label>
          <label className={label}>
            Send from
            <Input type="time" className="h-11" value={rules.startTime} onChange={e => set({ startTime: e.target.value })} required />
          </label>
          <label className={label}>
            Until
            <Input type="time" className="h-11" value={rules.endTime} onChange={e => set({ endTime: e.target.value })} required />
          </label>
          <label className={`${label} sm:col-span-2`}>
            Time zone
            <select className={selectClass} value={rules.timezone} onChange={e => set({ timezone: e.target.value })}>
              {zones.map(zone => (
                <option key={zone} value={zone}>{zone}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-4 flex items-start justify-between gap-4 text-sm">
          <span>
            <span className="block font-medium">Test mode</span>
            <span className={hint}>
              {settings.forceSafeMode ? "Kept on for everyone for now." : "Send every email to yourself so you can check it."}
            </span>
          </span>
          <Switch checked={test} disabled={settings.forceSafeMode} onCheckedChange={safeMode => set({ safeMode })} />
        </label>
        <p className={`mt-3 ${hint}`}>
          Each email waits at least {settings.delayMinutes} minutes before it can go, so you can read or cancel it.
        </p>

        <Button type="submit" className="mt-4 h-12 w-full sm:w-auto" disabled={save.isPending || !edited}>
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>
      </form>
      </details>

      <Emails title="Sent and cancelled" items={queue.history} timezone={rule.timezone} />

      {data.activity.length > 0 && (
        <details className={panel}>
          <summary className="min-h-8 cursor-pointer font-display text-lg">Activity</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {data.activity.map(entry => (
              <li key={entry.id}>
                <span className="text-muted-foreground">{moment(entry.at, rule.timezone)}</span> · {entry.action}: {entry.detail}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Emails({ title, items, timezone }: { title: string; items: QueueItem[]; timezone: string }) {
  if (!items.length) return null;

  return (
    <section className={panel}>
      <h2 className="font-display text-lg">{title}</h2>
      <ul className="mt-1 divide-y divide-border">
        {items.map(item => (
          <li key={item.id} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Link href={`/applications/${item.applicationId}`} className="min-w-0 text-foreground no-underline hover:underline">
                <span className="block font-medium">{item.title}</span>
                <span className={hint}>{item.company} · {item.test ? "test, to you" : item.to}</span>
              </Link>
              <Chip tone={item.bouncedAt || item.status === "cancelled" ? "missing" : item.status === "sent" ? "have" : "plain"}>
                {item.bouncedAt ? "Bounced" : QUEUE_LABEL[item.status]}
              </Chip>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {item.status === "sent" && item.sentAt
                ? `Sent ${moment(item.sentAt, timezone)}`
                : item.status === "scheduled"
                  ? `Goes after ${moment(item.scheduledAt, timezone)}`
                  : item.status === "confirm"
                    ? "The listing only names this as its contact email. Should your application go there? We'll remember your answer."
                    : (item.error ?? "")}
            </p>
            <div className="mt-1">
              <ItemActions item={item} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
