/**
 * The green part of Home: when the next CV goes, to whom, and how many have
 * really gone. It moves only when something real happens to an email.
 */
import type { Item } from "@/components/automation/SendRow";
import { Hexa } from "@/components/landing/Characters";
import { countdown, liveSteps, shortCompany } from "@/lib/agentHome";
import { burst } from "@/lib/burst";
import { StepList, useSince } from "@/components/automation/FormWatch";
import type { FormRow } from "@/components/home/useForms";
import { formSteps } from "@/lib/formSteps";
import { companyDomain } from "@shared/brand";
import { cn } from "@/lib/utils";
import { CompanyTile } from "@/shared/ui/Logo";
import { Check, Clock, FileText, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";

export type Moment = { item: Item; ok: boolean };

/** What just happened to an email since the last look, for as long as it is worth showing. */
export function useMoment(items: Item[]): Moment | null {
  const before = useRef<Map<string, string> | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  useEffect(() => {
    const seen = before.current;
    before.current = new Map(items.map(i => [i.id, i.status]));
    const changed = seen && items.find(i => (i.status === "sent" || i.status === "failed") && ["scheduled", "sending"].includes(seen.get(i.id) ?? ""));
    if (changed) setMoment({ item: changed, ok: changed.status === "sent" });
  }, [items]);
  useEffect(() => {
    if (!moment) return;
    const timer = setTimeout(() => setMoment(null), moment.ok ? 3200 : 1600);
    return () => clearTimeout(timer);
  }, [moment]);
  return moment;
}

const Envelope = ({ style }: { style?: React.CSSProperties }) => (
  <svg className="hs-env" style={style} viewBox="0 0 38 28" fill="#fff" stroke="#10201A" strokeWidth="2.6" strokeLinejoin="round">
    <rect x="2" y="2" width="34" height="23" rx="4" />
    <path d="m3 5 16 11L35 5" fill="none" />
  </svg>
);

type Props = {
  paused: boolean;
  /** They asked for nothing more today. */
  quiet: boolean;
  test: boolean;
  /** Being sent now, and the next one waiting. */
  going?: Item;
  next?: Item;
  moment: Moment | null;
  /** A company's form Hexa is filling right now. */
  form?: FormRow;
  /** When the wait for the next one began. */
  since: number;
  /** Emails gone today, which the daily limit counts. */
  sentToday: number;
  /** Every application that went out, by email or on a form. */
  totals: { today: number; week: number; month: number };
  limit: number;
  /** Jobs that fit right now, and the most the plan allows in a day. */
  fits: number;
  perDay: number | null;
  /** Sends left in the pass; null when nothing limits it. */
  left: number | null;
  zone: string;
  /** Something only the person can put right holds everything up. */
  stopped: boolean;
  onPause: () => void;
  onResume: () => void;
  busy: boolean;
  /** Brings an email up close, to read before it goes. */
  onRead: (id: string) => void;
  /** Opens hours and limits. */
  settings: ReactNode;
};

export default function Stage(p: Props) {
  const [now, setNow] = useState(() => new Date());
  const ticking = !p.paused && !p.stopped && !!p.next && !p.going && !p.moment && !p.form;
  useEffect(() => {
    if (!ticking) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  // An email leaving, or just gone, is over in seconds; the form is still there after it.
  const form = !p.moment && !p.going ? p.form : undefined;
  const since = useSince(form?.live?.since);
  const going = !!p.going || !!form;
  const target = form ? { id: form.applicationId, company: form.company, domain: companyDomain({ company: form.company }) } : p.moment?.item ?? p.going ?? (p.paused || p.stopped ? undefined : p.next);
  const sent = p.moment?.ok;
  const wait = p.next && countdown(p.next.scheduledAt, now, p.zone);
  const usedUp = p.left === 0;
  const who = (item: Item) => <b className="font-semibold">{item.test ? "you, as a test" : shortCompany(item.company)}</b>;

  const [big, words]: [string, ReactNode] = p.moment
    ? sent
      ? ["Sent!", <>Gone to {who(p.moment.item)} from your Gmail.</>]
      : ["Not sent", <>It didn't go to {who(p.moment.item)}. No send was used.</>]
    : form?.live
      ? [`${form.live.submit ? "Sending" : "Filling"} ${since}`, <><b className="font-semibold">{shortCompany(form.company)}</b>: {formSteps(form.live).find(s => s.state === "now")!.label.toLowerCase()}.</>]
    : p.paused
      ? ["Paused", "Nothing goes out until you start again."]
      : p.quiet && !p.going
        ? ["Resting", "Nothing more goes out today."]
      : p.going
        ? ["Sending", <>Your CV is on its way to {who(p.going)}.</>]
        : p.stopped
          ? ["I need you", "Fix the yellow box and I go on."]
        : usedUp
          ? ["0 left", <>Hexa still finds jobs. <Link href="/pricing" className="font-semibold text-white underline">Get more sends</Link></>]
          : p.next && wait
            ? [wait.big, wait.kind === "due" ? <>Your CV goes to {who(p.next)}.</> : wait.kind === "date" ? <>is when your CV goes to {who(p.next)}</> : <>until your CV goes to {who(p.next)}</>]
            : p.sentToday >= p.limit
              ? ["All done", "Every send for today is out. More go tomorrow."]
              : ["Looking", p.fits ? <>{p.perDay && <span className="lg:hidden">Up to {p.perDay} a day. </span>}Today: {p.fits} good {p.fits === 1 ? "job" : "jobs"} for you.</> : "Hexa checks for jobs that fit you every few minutes."];

  const from = Math.max(p.since, 0);
  const share = p.next ? (now.getTime() - from) / Math.max(1, Date.parse(p.next.scheduledAt) - from) : 0;
  const along = `${sent ? 100 : Math.min(94, Math.max(3, share * 100))}%`;

  const count = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!sent) return;
    burst(count.current, p.sentToday >= p.limit ? 34 : 18);
    navigator.vibrate?.(30);
  }, [sent, p.sentToday, p.limit]);

  const resting = p.paused || (p.quiet && !p.going) || usedUp || (p.stopped && !p.going);
  const steps = form?.live ? formSteps(form.live) : liveSteps({
    fits: p.fits,
    stage: p.moment ? (sent ? "sent" : "failed") : p.going ? "sending" : p.next && !resting ? "waiting" : null,
    test: p.test,
    resting: resting || p.sentToday >= p.limit,
  });
  const off = p.paused || p.quiet;

  return (
    <section
      aria-label="Auto Apply"
      className={cn("hs-stage relative shrink-0 overflow-hidden rounded-2xl bg-loud px-4 py-2.5 text-white lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:justify-center lg:gap-5 lg:overflow-y-auto lg:rounded-none lg:bg-transparent lg:p-0 lg:[scrollbar-width:none]", going && "is-sending", sent && "is-sent")}
    >
      <div className="lg:flex lg:items-center lg:gap-4">
        <div className="min-w-0 lg:flex-1">
          <p className="flex min-h-6 items-center gap-2 text-sm font-semibold lg:text-base">
            <span className={cn("size-2.5 shrink-0 rounded-full", p.paused || p.stopped ? "bg-white/50" : "hx-ring bg-sun")} aria-hidden />
            {p.paused ? "Auto Apply is paused" : p.stopped ? "Auto Apply is waiting" : p.test ? "Test mode: emails come to you" : "Auto Apply is on"}
          </p>
          <h1 className="loud whitespace-nowrap text-[1.75rem] font-extrabold leading-8 tabular-nums lg:mt-1 lg:text-5xl lg:leading-[1.05]">{big}</h1>
          <p className="truncate text-sm leading-snug lg:mt-1 lg:whitespace-normal lg:text-lg" role="status">{words}</p>
        </div>
        <Hexa
          mood={form ? "sending" : p.stopped && !p.paused ? "happy" : resting ? "asleep" : p.going ? "sending" : "happy"}
          className="hs-hexa absolute right-14 top-2 h-16 w-auto shrink-0 lg:static lg:h-36 [@media(max-height:700px)]:lg:h-28"
        />
      </div>

      <div className="hidden grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-2 lg:grid" aria-hidden>
        <span className="grid size-9 place-items-center rounded-[0.5rem] bg-white text-loud"><FileText className="size-5" /></span>
        <span className="hs-road">
          {target && !going && <span className="absolute left-0 top-3.5 h-[3px] rounded bg-sun" style={{ width: along }} />}
          {target && <Envelope style={going ? undefined : { left: along }} />}
        </span>
        {target ? (
          <CompanyTile key={target.id} name={target.company} domain={target.domain} className="hs-end size-9" />
        ) : (
          <span className="grid size-9 place-items-center rounded-[0.5rem] bg-white text-loud"><Clock className="size-5" /></span>
        )}
      </div>

      <div className="hidden lg:block">
        <StepList
          steps={steps}
          label="What Hexa is doing"
          after={i => !form && i === 2 && steps[2].state === "now" && p.next && (
            <button type="button" onClick={() => p.onRead(p.next!.id)} className="-my-2.5 ml-auto inline-flex min-h-11 items-center px-1 font-semibold underline underline-offset-4">Read it</button>
          )}
        />
      </div>

      <div className="mt-1.5 lg:mt-0">
        <div className="lg:flex lg:items-center lg:gap-5">
          <dl className="flex gap-5 tabular-nums lg:gap-7" aria-label="Applications sent">
            {([["Today", p.totals.today], ["This week", p.totals.week], ["This month", p.totals.month]] as const).map(([label, n], i) => (
              <div key={label} className="flex items-baseline gap-1.5 lg:flex-col-reverse lg:gap-0">
                <dt className="order-last whitespace-nowrap text-sm lg:order-none">{label}</dt>
                <dd className="text-lg font-bold leading-tight lg:text-3xl"><span ref={i ? undefined : count} key={n} className={cn("inline-block", sent && !i && "hx-slam")}>{n}</span></dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            disabled={p.busy}
            onClick={off ? p.onResume : p.onPause}
            aria-label={off ? "Start again" : "Pause"}
            className="absolute right-1.5 top-1.5 grid size-11 place-items-center rounded-full hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-sun active:scale-95 lg:static lg:ml-auto lg:flex lg:h-12 lg:w-auto lg:items-center lg:gap-2 lg:bg-white lg:px-5 lg:font-bold lg:text-loud lg:hover:bg-white/90"
          >
            {off ? <Play className="size-5" fill="currentColor" aria-hidden /> : <Pause className="size-5" aria-hidden />}
            <span className="max-lg:hidden">{off ? "Start again" : "Pause"}</span>
          </button>
        </div>
        <div className="flex min-h-9 flex-wrap items-center gap-x-5 text-sm lg:mt-2">
          {!p.test && <span className="max-lg:hidden">{p.sentToday} of {p.limit} emails today</span>}
          {p.settings}
        </div>
      </div>
    </section>
  );
}
