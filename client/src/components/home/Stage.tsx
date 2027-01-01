/**
 * The top of Home: when the next CV goes, to whom, and how much of today is
 * done. It moves only when something real happens to an email.
 */
import type { Item } from "@/components/automation/SendRow";
import { Hexa } from "@/components/landing/Characters";
import { countdown, shortCompany } from "@/lib/agentHome";
import { burst } from "@/lib/burst";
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

/** One ticket for each email the day allows. Past ten they would be slivers, so it becomes a bar. */
function Tickets({ sent, waiting, limit, stamped }: { sent: number; waiting: number; limit: number; stamped: boolean }) {
  const last = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!stamped) return;
    burst(last.current, sent >= limit ? 34 : 18);
    navigator.vibrate?.(30);
  }, [stamped, sent, limit]);
  if (limit > 10) {
    return (
      <span ref={last} className="block h-3 overflow-hidden rounded-full bg-white/25" aria-hidden>
        <span className="block h-full rounded-full bg-sun transition-[width] duration-500" style={{ width: `${Math.min(100, (sent / limit) * 100)}%` }} />
      </span>
    );
  }
  return (
    <span className="flex gap-1.5" aria-hidden>
      {Array.from({ length: limit }, (_, i) => (
        <span
          key={i}
          ref={i === sent - 1 ? last : undefined}
          className={cn("hs-ticket", i < sent ? "bg-sun text-coal" : i < sent + waiting ? "bg-white text-loud" : "bg-white/20", stamped && i === sent - 1 && "hx-slam")}
        >
          {i < sent ? <Check className="size-5" strokeWidth={3} /> : i + 1}
        </span>
      ))}
    </span>
  );
}

type Props = {
  paused: boolean;
  test: boolean;
  /** Being sent now, and the next one waiting. */
  going?: Item;
  next?: Item;
  moment: Moment | null;
  /** When the wait for the next one began. */
  since: number;
  sentToday: number;
  waitingToday: number;
  limit: number;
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
      : p.going
        ? ["Sending", <>Your CV is on its way to {who(p.going)}.</>]
        : usedUp
          ? ["0 left", <>Hexa still finds jobs. <Link href="/pricing" className="font-semibold text-white underline">Get more sends</Link></>]
          : p.next && wait
            ? [wait.big, wait.kind === "due" ? <>Your CV goes to {who(p.next)}.</> : wait.kind === "date" ? <>is when your CV goes to {who(p.next)}</> : <>until your CV goes to {who(p.next)}</>]
            : p.sentToday >= p.limit
              ? ["All done", "Every send for today is out. More go tomorrow."]
              : ["Looking", "Hexa checks for jobs that fit you every few minutes."];

  const from = Math.max(p.since, 0);
  const share = p.next ? (now.getTime() - from) / Math.max(1, Date.parse(p.next.scheduledAt) - from) : 0;
  const along = `${sent ? 100 : Math.min(94, Math.max(3, share * 100))}%`;

  return (
    <section
      aria-label="Auto Apply"
      className={cn("hs-stage relative overflow-hidden rounded-2xl bg-loud px-4 py-3 text-white lg:rounded-3xl lg:grid lg:grid-cols-[auto_minmax(0,1fr)_minmax(16rem,26rem)] lg:items-center lg:gap-x-8 lg:px-7 lg:py-5", p.going && "is-sending", sent && "is-sent")}
    >
      <Hexa
        mood={p.paused || usedUp ? "asleep" : p.going ? "sending" : "happy"}
        className="hs-hexa absolute right-14 top-2 h-[4.5rem] w-auto lg:static lg:row-span-2 lg:row-start-1 lg:h-36"
      />
      <div className="min-w-0 lg:row-start-1">
        <p className="flex min-h-7 items-center gap-2 text-sm font-semibold">
          <span className={cn("size-2.5 shrink-0 rounded-full", p.paused ? "bg-white/50" : "hx-ring bg-sun")} aria-hidden />
          {p.paused ? "Auto Apply is paused" : p.test ? "Test mode: emails come to you" : "Auto Apply is on"}
          <button
            type="button"
            disabled={p.busy}
            onClick={p.paused ? p.onResume : p.onPause}
            aria-label={p.paused ? "Start again" : "Pause"}
            className="absolute right-1.5 top-1.5 grid size-11 place-items-center rounded-full hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-sun active:scale-95 lg:static lg:-my-2"
          >
            {p.paused ? <Play className="size-5" fill="currentColor" aria-hidden /> : <Pause className="size-5" aria-hidden />}
          </button>
        </p>
        <h1 className={cn("loud whitespace-nowrap font-extrabold tabular-nums", "text-[2rem] leading-[2.25rem]", big.length > 5 ? "lg:text-5xl" : "lg:text-7xl")}>{big}</h1>
        <p className="truncate leading-snug lg:mt-1 lg:whitespace-normal lg:text-lg" role="status">{words}</p>
      </div>
      <div className="hidden grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-2 lg:col-span-2 lg:col-start-2 lg:row-start-2 lg:mt-3 lg:grid" aria-hidden>
        <span className="grid size-9 place-items-center rounded-[0.625rem] bg-white text-loud"><FileText className="size-5" /></span>
        <span className="hs-road">
          {target && !p.going && <span className="absolute left-0 top-3.5 h-[3px] rounded bg-sun" style={{ width: along }} />}
          {target && <Envelope style={p.going ? undefined : { left: along }} />}
        </span>
        {target ? (
          <CompanyTile key={target.id} name={target.company} domain={target.domain} className="hs-end size-9" />
        ) : (
          <span className="grid size-9 place-items-center rounded-[0.625rem] bg-white text-loud"><Clock className="size-5" /></span>
        )}
      </div>
      <div className="mt-2 lg:col-start-3 lg:row-start-1 lg:mt-0">
        <span className="block h-1.5 overflow-hidden rounded-full bg-white/25 lg:hidden" aria-hidden>
          <span className="block h-full rounded-full bg-sun transition-[width] duration-500" style={{ width: `${Math.min(100, (p.sentToday / p.limit) * 100)}%` }} />
        </span>
        <span className="hidden lg:block"><Tickets sent={p.sentToday} waiting={p.waitingToday} limit={p.limit} stamped={!!sent} /></span>
        <p className="mt-1 flex min-h-9 items-center justify-between gap-3 text-sm">
          <span>{p.sentToday} of {p.limit} sent today</span>
          {p.settings}
        </p>
      </div>
    </section>
  );
}
