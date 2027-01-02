/** Auto Apply on one page: on or paused, when it sends, Gmail, and the rest behind one tap. */
import { useAuth } from "@/_core/hooks/useAuth";
import { onError } from "@/components/automation/ItemActions";
import { FixButton, GmailCard } from "@/components/automation/Fixes";
import { GoLive, StopAll } from "@/components/automation/LiveControls";
import { rulesOf } from "@/components/automation/rules";
import SchedulePanel from "@/components/automation/SchedulePanel";
import Page, { hint } from "@/components/career/Page";
import { selectClass } from "@/components/jobs/parts";
import { Hexa } from "@/components/landing/Characters";
import { previewCvPdf } from "@/lib/pdfExport";
import { setupHref } from "@/lib/setup";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Switch } from "@/shared/ui/switch";
import { resumeSections } from "@shared/applications";
import type { SendRules } from "@shared/automation";
import { ChevronDown, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Link, Redirect, useLocation, useSearch } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];

const moment = (iso: string, timezone: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: timezone });

const ZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York"];

export default function AutoApply() {
  return (
    <Page title="Auto Apply">
      <Controls />
    </Page>
  );
}

function Controls() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const overview = trpc.automation.overview.useQuery(undefined, { enabled: !!user, refetchInterval: 60_000 });
  const refresh = () => utils.automation.overview.invalidate();
  const finish = trpc.gmail.finish.useMutation({
    onSuccess: () => {
      toast.success("Gmail connected.");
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

  if (overview.isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  const data = overview.data;
  if (!data) return <p role="alert">{overview.error?.message}</p>;
  // While it is off, setting it up comes first, once Gmail's answer is in.
  if (data.rule.status === "off")
    return finish.isPending || /\b(ticket|gmail)=/.test(search) ? <Skeleton className="h-64 rounded-2xl" /> : <Redirect to={setupHref(data.rule)} replace />;

  return (
    <div className="grid gap-4">
      <Status data={data} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SchedulePanel data={data} />
        <div className="grid gap-4">
          <GmailCard gmail={data.gmail} />
          <MoreSettings data={data} />
          {data.activity.length > 0 && (
            <Fold title="What Hexa did">
              <ul className="divide-y divide-border text-sm">
                {data.activity.map(entry => (
                  <li key={entry.id} className="grid gap-x-4 py-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <span className="text-muted-foreground">{moment(entry.at, data.rule.timezone)}</span>
                    <span className="break-words">{entry.action}: {entry.detail}</span>
                  </li>
                ))}
              </ul>
            </Fold>
          )}
        </div>
      </div>
    </div>
  );
}

function Status({ data }: { data: Overview }) {
  const { rule, settings } = data;
  const utils = trpc.useUtils();
  const options = { onSuccess: () => utils.automation.invalidate(), onError };
  const pause = trpc.automation.pause.useMutation(options);
  const resume = trpc.automation.resume.useMutation(options);
  const on = rule.status === "active";
  const test = rule.safeMode || settings.forceSafeMode;
  return (
    <section aria-label="Auto Apply" className="rounded-2xl bg-loud p-5 text-white sm:px-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <Hexa mood={on ? "happy" : "asleep"} className="h-20 w-auto shrink-0 max-sm:hidden" />
        <div className="min-w-0 flex-1 basis-64" aria-live="polite">
          <h2 className="loud text-3xl font-extrabold leading-none">{on ? "Auto Apply is on" : "Auto Apply is paused"}</h2>
          <p className="mt-2">{test ? "Test mode: every email comes to you." : "Emails go to employers."}</p>
          <p className="text-sm">
            {data.used.today} sent today, {data.used.month} of {Math.min(rule.monthlyLimit, settings.maxMonthlyLimit)} in the last 30 days.
            {data.aiSpent && " AI allowance used up."}
          </p>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Button className="h-12 flex-1 rounded-full bg-white px-6 text-base font-bold text-loud hover:bg-white/90" loading={pause.isPending || resume.isPending} onClick={() => (on ? pause : resume).mutate()}>
            {on ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />} {on ? "Pause" : "Start again"}
          </Button>
          <StopAll>
            <Button variant="outline" className="h-12 flex-1 rounded-full border-white bg-transparent px-6 text-base text-white hover:bg-white/15 hover:text-white">Stop all</Button>
          </StopAll>
        </div>
      </div>
      {rule.note && rule.note !== "You paused it." ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sun px-4 py-2.5 font-medium text-coal">
          <p>{rule.note}</p>
          <FixButton note={rule.note} className="h-11 rounded-full bg-coal px-5 text-white hover:bg-coal/90" />
        </div>
      ) : rule.safeMode && !settings.forceSafeMode ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sun px-4 py-2.5 font-medium text-coal">
          <p>Employers get nothing yet. Happy with the tests?</p>
          <GoLive data={data}><Button className="h-11 rounded-full bg-coal px-5 text-white hover:bg-coal/90">Send to employers</Button></GoLive>
        </div>
      ) : null}
    </section>
  );
}

function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl border border-border bg-card px-4">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
        {title} <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

function MoreSettings({ data }: { data: Overview }) {
  const { rule, settings } = data;
  const utils = trpc.useUtils();
  const resumes = trpc.resume.list.useQuery();
  const save = trpc.automation.save.useMutation({ onError });
  // Only what was changed here, so saving never puts back old times from the panel beside it.
  const [edited, setEdited] = useState<Partial<SendRules>>({});
  const rules: SendRules = { ...rulesOf(data, rule.resumeId || resumes.data?.[0]?.id || ""), ...edited };
  const set = (patch: Partial<SendRules>) => setEdited(now => ({ ...now, ...patch }));
  const chosen = resumes.data?.find(cv => cv.id === rules.resumeId);
  const test = rules.safeMode || settings.forceSafeMode;
  const zones = Array.from(new Set([rules.timezone, Intl.DateTimeFormat().resolvedOptions().timeZone, ...ZONES]));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await save.mutateAsync(rules);
      toast.success("Saved.");
      setEdited({});
    } catch {
      /* The error is already on screen. */
    }
    await utils.automation.overview.invalidate();
  };
  const label = "flex flex-col gap-1.5 text-sm font-medium";
  const line = "flex min-h-11 items-center justify-between gap-4 text-sm font-medium";
  return (
    <Fold title="More settings" open={window.location.hash === "#more"}>
      <form onSubmit={submit} className="grid gap-4">
        <p className={hint}>Jobs come from <Link href="/profile" className="underline">your details</Link>: roles, cities and companies to skip.</p>
        <label className={label}>
          CV to start from
          <select className={selectClass} value={rules.resumeId} onChange={e => set({ resumeId: e.target.value })} required>
            {!resumes.data?.length && <option value="">No CV yet</option>}
            {resumes.data?.map(cv => <option key={cv.id} value={cv.id}>{cv.title}</option>)}
          </select>
        </label>
        {resumes.data && !resumes.data.length ? (
          <Link href="/cv" className="text-sm underline">Add your CV first</Link>
        ) : (
          <Button
            type="button"
            variant="link"
            className="-my-3 h-11 justify-self-start px-0 underline"
            disabled={!chosen}
            onClick={() => chosen && previewCvPdf(resumeSections(chosen.content), chosen.templateId).catch(error => toast.error(error instanceof Error ? error.message : "Couldn't make the PDF."))}
          >
            See this CV as a PDF
          </Button>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>
            Most a week
            <Input type="number" className="h-11" min={1} max={settings.maxWeeklyLimit} value={rules.weeklyLimit || ""} required onChange={e => set({ weeklyLimit: Number(e.target.value) })} />
          </label>
          <label className={label}>
            Most in 30 days
            <Input type="number" className="h-11" min={1} max={settings.maxMonthlyLimit} value={rules.monthlyLimit || ""} required onChange={e => set({ monthlyLimit: Number(e.target.value) })} />
          </label>
        </div>
        <label className={label}>
          Time zone
          <select className={selectClass} value={rules.timezone} onChange={e => set({ timezone: e.target.value })}>
            {zones.map(zone => <option key={zone} value={zone}>{zone}</option>)}
          </select>
        </label>
        <label className={line}>
          Monday to Friday only
          <Switch checked={!!rules.weekdaysOnly} onCheckedChange={weekdaysOnly => set({ weekdaysOnly })} />
        </label>
        {/* Leaving tests is the button at the top, which asks first. */}
        {(!rule.safeMode || settings.forceSafeMode) && (
          <label className={line}>
            <span>
              Test mode
              <span className={`block font-normal ${hint}`}>{settings.forceSafeMode ? "Kept on for everyone for now." : "Every email comes to you, not to employers."}</span>
            </span>
            <Switch aria-label="Test mode" checked={test} disabled={settings.forceSafeMode} onCheckedChange={safeMode => set({ safeMode })} />
          </label>
        )}
        <p className={hint}>Each email waits at least {settings.delayMinutes} minutes, so you can read it or stop it.</p>
        <Button type="submit" className="h-11 rounded-full" loading={save.isPending} disabled={!Object.keys(edited).length}>Save changes</Button>
      </form>
    </Fold>
  );
}
