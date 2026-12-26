/** Auto Apply: connect Gmail, set the rules, switch it on, and see every email. */
import { useAuth } from "@/_core/hooks/useAuth";
import { previewCvPdf } from "@/lib/pdfExport";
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

/** Field checks come back as a list; show the first message of it. */
const errorText = (error: { message: string }) => error.message.match(/"message":\s*"([^"]+)"/)?.[1] ?? error.message;
const onError = (error: { message: string }) => toast.error(errorText(error));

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
  const [consent, setConsent] = useState(false);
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
  const activate = trpc.automation.activate.useMutation({ onError });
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
  const { rule, settings, gmail, counts } = data;
  const rules: SendRules = edited ?? {
    resumeId: rule.resumeId || resumes.data?.[0]?.id || "",
    dailyLimit: rule.dailyLimit,
    weeklyLimit: rule.weeklyLimit,
    startTime: rule.startTime,
    endTime: rule.endTime,
    timezone: rule.timezone,
    safeMode: rule.safeMode,
  };
  const set = (patch: Partial<SendRules>) => setEdited({ ...rules, ...patch });
  const chosen = resumes.data?.find(cv => cv.id === rules.resumeId);
  const test = rules.safeMode || settings.forceSafeMode;
  const off = rule.status === "off";
  const connected = gmail.status === "connected";
  const busy = save.isPending || activate.isPending;
  const zones = Array.from(new Set([rules.timezone, Intl.DateTimeFormat().resolvedOptions().timeZone, ...ZONES]));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const saved = await save.mutateAsync(rules);
      if (off) {
        await activate.mutateAsync({ consent: true });
        toast.success("Auto Apply is on.");
      } else {
        toast.success(saved.needsActivation ? "Saved. Activate again to send to employers." : "Saved.");
      }
      setConsent(false);
      await refresh();
      setEdited(null);
    } catch {
      await refresh(); // the error is already on screen
    }
  };

  const label = "flex flex-col gap-1 text-sm font-medium";

  return (
    <>
      <section className={panel} aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl">
              {rule.status === "active" ? "On" : rule.status === "paused" ? "Paused" : "Off"}
            </h2>
            <p className={hint}>
              {rule.status === "off"
                ? "Nothing is sent until you activate it."
                : test
                  ? "Test mode: every email goes to your own inbox."
                  : "Emails go to the addresses employers give for applications."}
            </p>
            {!off && (
              <p className={hint}>
                Sent {data.used.today} today, {data.used.month} of {settings.maxMonthlyLimit} in the last 30 days.
              </p>
            )}
          </div>
          {!off && (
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
          )}
        </div>
        {rule.note && <p className="mt-3 rounded-lg border border-border bg-muted px-3 py-2 text-sm">{rule.note}</p>}
        {!data.allowed && (
          <Button asChild className="mt-3 h-11">
            <Link href="/pricing">Get the Pro pass</Link>
          </Button>
        )}
      </section>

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

      <form onSubmit={submit} className={panel}>
        <h2 className="font-display text-lg">Your rules</h2>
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
          <label className={label}>
            Most emails a day
            <Input
              type="number"
              className="h-11"
              min={1}
              max={settings.maxDailyLimit}
              value={rules.dailyLimit}
              onChange={e => set({ dailyLimit: Number(e.target.value) })}
            />
          </label>
          <label className={label}>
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

        {off && (
          <label className="mt-3 flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>
              {test
                ? "Prepare applications and email them to my own address."
                : "Email my CV to employers from my Gmail, without asking me each time, within these limits."}
            </span>
          </label>
        )}
        <Button type="submit" className="mt-4 h-12 w-full sm:w-auto" disabled={busy || (off ? !consent || !connected || !data.allowed : !edited)}>
          {busy ? "Saving…" : off ? "Activate Auto Apply" : "Save changes"}
        </Button>
        {off && !connected && <p className={`mt-2 ${hint}`}>Connect Gmail to activate.</p>}
      </form>

      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
        {[
          ["Open jobs", counts.discovered],
          ["Suit you", counts.suitable],
          ["Take email", counts.emailable],
          ["Waiting", counts.scheduled],
          ["Sent", counts.sent],
          ["Need you", counts.failed],
        ].map(([name, value]) => (
          <div key={name} className="bg-card px-3 py-3">
            <dt className="text-xs text-muted-foreground">{name}</dt>
            <dd className="font-display text-2xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {counts.emailable === 0 && (
        <p className={hint}>
          No suitable job gives an application email right now. <Link href="/jobs/add" className="underline">Add a hiring post</Link> that
          asks for your CV by email.
        </p>
      )}

      <Emails items={data.items} timezone={rule.timezone} onChange={refresh} />

      {data.byHand.length > 0 && (
        <section className={panel}>
          <h2 className="font-display text-lg">Apply on their website</h2>
          <p className={hint}>These suit you but don't take email.</p>
          <ul className="mt-2 divide-y divide-border">
            {data.byHand.map(job => (
              <li key={job.jobId ?? job.postId}>
                <Link
                  href={job.jobId ? `/jobs/${job.jobId}` : `/apply/new?post=${job.postId}`}
                  className="block py-3 text-foreground no-underline hover:underline"
                >
                  <span className="block font-medium">{job.title}</span>
                  <span className={hint}>{job.company}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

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

function Emails({ items, timezone, onChange }: { items: QueueItem[]; timezone: string; onChange: () => void }) {
  const options = { onSuccess: onChange, onError };
  const cancel = trpc.automation.cancel.useMutation(options);
  const retry = trpc.automation.retry.useMutation(options);
  const resolve = trpc.automation.resolve.useMutation(options);
  const confirm = trpc.automation.confirm.useMutation(options);
  if (!items.length) return null;

  return (
    <section className={panel}>
      <h2 className="font-display text-lg">Emails</h2>
      <ul className="mt-1 divide-y divide-border">
        {items.map(item => (
          <li key={item.id} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Link href={`/applications/${item.applicationId}`} className="min-w-0 text-foreground no-underline hover:underline">
                <span className="block font-medium">{item.title}</span>
                <span className={hint}>{item.company} · {item.test ? "test, to you" : item.to}</span>
              </Link>
              <Chip tone={item.status === "sent" ? "have" : item.status === "cancelled" ? "missing" : "plain"}>
                {QUEUE_LABEL[item.status]}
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
            <div className="mt-1 flex flex-wrap gap-2 empty:hidden">
              {item.status === "confirm" && (
                <>
                  <Button className="h-11" disabled={confirm.isPending} onClick={() => confirm.mutate({ id: item.id })}>
                    Yes, send it
                  </Button>
                  <Button variant="outline" className="h-11" disabled={cancel.isPending} onClick={() => cancel.mutate({ id: item.id })}>
                    Don't send
                  </Button>
                </>
              )}
              {item.status === "scheduled" && (
                <Button variant="outline" className="h-11" disabled={cancel.isPending} onClick={() => cancel.mutate({ id: item.id })}>
                  Cancel
                </Button>
              )}
              {item.status === "failed" && (
                <Button variant="outline" className="h-11" disabled={retry.isPending} onClick={() => retry.mutate({ id: item.id })}>
                  Try again
                </Button>
              )}
              {item.status === "check" && (
                <>
                  <Button variant="outline" className="h-11" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: item.id, sent: true })}>
                    It's in my Sent folder
                  </Button>
                  <Button variant="outline" className="h-11" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: item.id, sent: false })}>
                    Not there, send again
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
