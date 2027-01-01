/**
 * The strip on top of Home: when the next CV goes, to whom, and how many have
 * really gone. It moves only when something real happens to an email.
 */
import type { Item } from "@/components/automation/SendRow";
import { Hexa } from "@/components/landing/Characters";
import { countdown, shortCompany } from "@/lib/agentHome";
import { burst } from "@/lib/burst";
import { cn } from "@/lib/utils";
import { CompanyTile } from "@/shared/ui/Logo";
import { Clock, FileText, Pause, Play } from "lucide-react";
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
  onPause: () => void;
  onResume: () => void;
  busy: boolean;
  /** Opens hours and limits. */
  settings: ReactNode;
};

export default function Stage(p: Props) {
  const [now, setNow] = useState(() => new Date());
  const ticking = !p.paused && !!p.next && !p.going && !p.moment;
  useEffect(() => {
    if (!ticking) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  const target = p.moment?.item ?? p.going ?? (p.paused ? undefined : p.next);
  const sent = p.moment?.ok;
  const wait = p.next && countdown(p.next.scheduledAt, now, p.zone);
  const usedUp = p.left === 0;
  const who = (item: Item) => <b className="font-semibold">{item.test ? "you, as a test" : shortCompany(item.company)}</b>;

  const [big, words]: [string, ReactNode] = p.moment
    ? sent
      ? ["Sent!", <>Gone to {who(p.moment.item)} from your Gmail.</>]
      : ["Not sent", <>It didn't go to {who(p.moment.item)}. No send was used.</>]
    : p.paused
      ? ["Paused", "Nothing goes out until you start again."]
      : p.quiet && !p.going
        ? ["Resting", "Nothing more goes out today."]
      : p.going
        ? ["Sending", <>Your CV is on its way to {who(p.going)}.</>]
        : usedUp
          ? ["0 left", <>Hexa still finds jobs. <Link href="/pricing" className="font-semibold text-white underline">Get more sends</Link></>]
          : p.next && wait
            ? [wait.big, wait.kind === "due" ? <>Your CV goes to {who(p.next)}.</> : wait.kind === "date" ? <>is when your CV goes to {who(p.next)}</> : <>until your CV goes to {who(p.next)}</>]
            : p.sentToday >= p.limit
              ? ["All done", "Every send for today is out. More go tomorrow."]
              : ["Looking", p.perDay && p.fits ? `Up to ${p.perDay} a day. Today: ${p.fits} good ${p.fits === 1 ? "job" : "jobs"} for you.` : "Hexa checks for jobs that fit you every few minutes."];

  const from = Math.max(p.since, 0);
  const share = p.next ? (now.getTime() - from) / Math.max(1, Date.parse(p.next.scheduledAt) - from) : 0;
  const along = `${sent ? 100 : Math.min(94, Math.max(3, share * 100))}%`;

  const count = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!sent) return;
    burst(count.current, p.sentToday >= p.limit ? 34 : 18);
    navigator.vibrate?.(30);
  }, [sent, p.sentToday, p.limit]);

  return (
    <section
      aria-label="Auto Apply"
      className={cn("hs-stage relative shrink-0 overflow-hidden rounded-2xl bg-loud px-4 py-2.5 text-white lg:grid lg:min-h-[5.5rem] lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-x-5 xl:grid-cols-[auto_auto_minmax(4rem,1fr)_auto] lg:py-2 lg:pl-5 lg:pr-3", p.going && "is-sending", sent && "is-sent")}
    >
      <Hexa
        mood={p.paused || p.quiet || usedUp ? "asleep" : p.going ? "sending" : "happy"}
        className="hs-hexa absolute right-14 top-2 h-16 w-auto lg:static lg:-mb-5 lg:h-[5.5rem]"
      />
      <div className="min-w-0 lg:max-w-80">
        <p className="flex min-h-6 items-center gap-2 text-sm font-semibold">
          <span className={cn("size-2.5 shrink-0 rounded-full", p.paused ? "bg-white/50" : "hx-ring bg-sun")} aria-hidden />
          {p.paused ? "Auto Apply is paused" : p.test ? "Test mode: emails come to you" : "Auto Apply is on"}
        </p>
        <h1 className="loud whitespace-nowrap text-[1.75rem] font-extrabold leading-8 tabular-nums">{big}</h1>
        <p className="truncate text-sm leading-snug" role="status">{words}</p>
      </div>
      <div className="hidden grid-cols-[2rem_minmax(0,1fr)_2rem] items-center gap-2 xl:grid" aria-hidden>
        <span className="grid size-8 place-items-center rounded-[0.5rem] bg-white text-loud"><FileText className="size-4" /></span>
        <span className="hs-road">
          {target && !p.going && <span className="absolute left-0 top-3.5 h-[3px] rounded bg-sun" style={{ width: along }} />}
          {target && <Envelope style={p.going ? undefined : { left: along }} />}
        </span>
        {target ? (
          <CompanyTile key={target.id} name={target.company} domain={target.domain} className="hs-end size-8" />
        ) : (
          <span className="grid size-8 place-items-center rounded-[0.5rem] bg-white text-loud"><Clock className="size-4" /></span>
        )}
      </div>
      <div className="mt-1.5 lg:mt-0 lg:flex lg:items-center lg:gap-4">
        <dl className="flex gap-5 tabular-nums lg:gap-4" aria-label="Applications sent">
          {([["Today", p.totals.today], ["This week", p.totals.week], ["This month", p.totals.month]] as const).map(([label, n], i) => (
            <div key={label} className="flex items-baseline gap-1.5 lg:block lg:text-center">
              <dd className="text-lg font-bold leading-tight lg:text-2xl"><span ref={i ? undefined : count} key={n} className={cn("inline-block", sent && !i && "hx-slam")}>{n}</span></dd>
              <dt className="order-last whitespace-nowrap text-sm">{label}</dt>
            </div>
          ))}
        </dl>
        <div className="flex min-h-9 items-center text-sm lg:block lg:border-l lg:border-white/30 lg:pl-4">
          <span className="max-lg:hidden lg:block lg:whitespace-nowrap">{p.test ? "" : `${p.sentToday} of ${p.limit} emails today`}</span>
          {p.settings}
        </div>
        <button
          type="button"
          disabled={p.busy}
          onClick={p.paused || p.quiet ? p.onResume : p.onPause}
          aria-label={p.paused || p.quiet ? "Start again" : "Pause"}
          className="absolute right-1.5 top-1.5 grid size-11 place-items-center rounded-full hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-sun active:scale-95 lg:static lg:size-12 lg:bg-white lg:text-loud lg:hover:bg-white/90"
        >
          {p.paused || p.quiet ? <Play className="size-5" fill="currentColor" aria-hidden /> : <Pause className="size-5" aria-hidden />}
        </button>
      </div>
    </section>
  );
}
