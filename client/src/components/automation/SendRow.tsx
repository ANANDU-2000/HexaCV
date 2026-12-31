/** One application on one line: when, to whom, from which job site, and where it has got to. */
import ItemActions, { onError } from "@/components/automation/ItemActions";
import { whenParts } from "@/lib/agentHome";
import { cn } from "@/lib/utils";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { CompanyTile, SiteMark } from "@/shared/ui/Logo";
import { clock, QUEUE_LABEL } from "@shared/automation";
import type { Site } from "@shared/brand";
import { AlertTriangle, Ban, Check, ChevronDown, Clock, FileText, Hand, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type Overview = RouterOutputs["automation"]["overview"];
export type Item = Overview["items"][number];

const TONE = {
  done: "bg-success-soft text-success",
  next: "bg-info-soft text-info",
  you: "bg-warning-soft text-warning",
  off: "bg-muted text-muted-foreground",
};

export function Pill({ tone, icon: Icon, children }: { tone: keyof typeof TONE; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={cn("inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold", TONE[tone])}>
      {Icon ? <Icon className="size-3.5" strokeWidth={2.5} aria-hidden /> : <Dots />}
      {children}
    </span>
  );
}

const Dots = () => (
  <span className="flex gap-0.5" aria-hidden>
    {[0, 150, 300].map(delay => (
      <span key={delay} className="hx-dot size-1.5 rounded-full bg-current" style={{ "--delay": `${delay}ms` } as React.CSSProperties} />
    ))}
  </span>
);

/** The shared shape of a row, for emails and for jobs that need the person. */
export function RowShell({ company, domain, site, siteLabel, title, detail, time, day, pill, open, children }: {
  company: string;
  domain: string | null;
  site: Site | null;
  siteLabel: string;
  title: string;
  detail: string;
  time: string;
  day?: string;
  pill: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group">
      <summary className="grid min-h-16 cursor-pointer list-none grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @xl:grid-cols-[2.75rem_minmax(0,1fr)_1.25rem_5.5rem_8rem_1rem] @3xl:grid-cols-[2.75rem_minmax(0,1fr)_8.5rem_6rem_8.5rem_1rem] @xl:gap-x-4 [&::-webkit-details-marker]:hidden">
        <span className="@xl:hidden"><CompanyTile name={company} domain={domain} site={site} /></span>
        <span className="hidden @xl:block"><CompanyTile name={company} domain={domain} /></span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block truncate text-sm text-muted-foreground">{detail}</span>
        </span>
        <span className="hidden min-w-0 items-center gap-2 text-sm text-muted-foreground @xl:flex">
          {site && <SiteMark site={site} />}
          <span className="truncate @max-3xl:sr-only">{site?.name ?? siteLabel}</span>
        </span>
        <span className="hidden leading-tight @xl:block">
          <span className="block whitespace-nowrap font-semibold tabular-nums">{time}</span>
          {day && <span className="block text-sm text-muted-foreground">{day}</span>}
        </span>
        <span className="grid justify-items-end gap-1 @xl:justify-items-start">
          <span className="whitespace-nowrap text-sm font-semibold tabular-nums @xl:hidden">{day && day !== "Today" ? `${day}, ${time}` : time}</span>
          {pill}
        </span>
        <ChevronDown className="hidden size-4 text-muted-foreground transition-transform group-open:rotate-180 @xl:block" aria-hidden />
      </summary>
      <div className="space-y-3 bg-muted/40 px-4 pb-4 pt-3 text-sm @xl:pl-[4.75rem]">{children}</div>
    </details>
  );
}

/** The CV on its way to the company. Shown only while the email is really being sent. */
function Flight({ item }: { item: Item }) {
  return (
    <div role="status" className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-x-2 border-t border-border bg-primary-soft px-4 py-2.5">
      <span className="grid size-9 place-items-center rounded-lg bg-white text-loud ring-1 ring-black/10"><FileText className="size-5" aria-hidden /></span>
      <span className="relative h-9 overflow-hidden" aria-hidden>
        <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-loud/40" />
        <svg viewBox="0 0 36 28" className="hx-fly absolute top-1/2 -mt-3.5 h-7 w-9" fill="#fff" stroke="#10201A" strokeWidth="2.5" strokeLinejoin="round">
          <rect x="2" y="3" width="32" height="22" rx="4" />
          <path d="m3 6 15 11L33 6" fill="none" />
        </svg>
      </span>
      <CompanyTile name={item.company} domain={item.domain} className="size-9" />
      <span className="col-span-3 mt-1 text-sm font-medium text-primary-dark">
        Sending your CV {item.test ? "to your own inbox" : `to ${item.company}`} from your Gmail
      </span>
    </div>
  );
}

/** The `datetime-local` value for an instant in the person's own zone, and back. */
const toLocal = (iso: string, zone: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: zone }).slice(0, 16).replace(" ", "T");
function fromLocal(value: string, zone: string): string {
  const guess = new Date(`${value}:00Z`).getTime();
  const shown = new Date(`${toLocal(new Date(guess).toISOString(), zone)}:00Z`).getTime();
  return new Date(guess - (shown - guess)).toISOString();
}

function ChangeTime({ item, rule, onDone }: { item: Item; rule: Overview["rule"]; onDone: () => void }) {
  const utils = trpc.useUtils();
  const [at, setAt] = useState(toLocal(item.scheduledAt, rule.timezone));
  const move = trpc.automation.reschedule.useMutation({
    onSuccess: async () => {
      toast.success("Time changed.");
      await utils.automation.invalidate();
      onDone();
    },
    onError,
  });
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={event => {
        event.preventDefault();
        move.mutate({ id: item.id, at: fromLocal(at, rule.timezone) });
      }}
    >
      <label className="flex flex-col gap-1.5 font-medium">
        Send it at
        <Input type="datetime-local" step={300} className="h-11 w-60 bg-card" value={at} onChange={e => setAt(e.target.value)} required />
      </label>
      <Button type="submit" className="h-11" loading={move.isPending}>Save time</Button>
      <Button type="button" variant="ghost" className="h-11" onClick={onDone}>Keep it</Button>
      {!item.manual && (
        <p className="w-full text-muted-foreground">Between {clock(rule.startTime)} and {clock(rule.endTime)}, your sending hours.</p>
      )}
    </form>
  );
}

function pillOf(item: Item, sending: boolean) {
  if (sending) return <Pill tone="next">Sending</Pill>;
  if (item.bouncedAt) return <Pill tone="you" icon={AlertTriangle}>Bounced</Pill>;
  if (item.status === "sent") return <Pill tone="done" icon={Check}>{item.test ? "Sent to you" : "Sent"}</Pill>;
  if (item.status === "scheduled") return <Pill tone="next" icon={Clock}>Scheduled</Pill>;
  if (item.status === "cancelled") return <Pill tone="off" icon={Ban}>Cancelled</Pill>;
  if (item.status === "check") return <Pill tone="you" icon={Hand}>Check it</Pill>;
  return <Pill tone="you" icon={item.status === "failed" ? AlertTriangle : Hand}>{QUEUE_LABEL[item.status]}</Pill>;
}

export default function SendRow({ item, rule, now, open }: { item: Item; rule: Overview["rule"]; now: Date; open?: boolean }) {
  const utils = trpc.useUtils();
  const [moving, setMoving] = useState(false);
  const send = trpc.automation.send.useMutation({
    onSuccess: async () => {
      toast.success(item.test ? "Sent to your own inbox." : `Sent to ${item.company}.`);
      await Promise.all([utils.automation.invalidate(), utils.applications.invalidate()]);
    },
    onError: async error => {
      onError(error);
      await utils.automation.invalidate();
    },
  });

  const sending = send.isPending || item.status === "sending";
  const sent = item.status === "sent";
  const waiting = item.status === "scheduled" && !sending;
  const [time, day] = whenParts(item.sentAt ?? item.scheduledAt, rule.timezone, now);
  const asking = item.status === "confirm";

  return (
    <li>
      <RowShell
        company={item.company}
        domain={item.domain}
        site={item.site}
        siteLabel={item.postId ? "You added it" : "Company site"}
        title={item.title}
        detail={[item.company, item.location].filter(Boolean).join(", ")}
        time={asking ? "Your call" : time}
        day={asking ? undefined : day}
        pill={pillOf(item, sending)}
        open={open}
      >
        <p>
          {item.test ? "A test: it goes to your own inbox, not to " : sent ? "Went to " : "Goes to "}
          <b className="break-all">{item.to}</b>
          {sent && !item.test && !item.bouncedAt && ". Gmail accepted it; that doesn't mean it was read"}.
        </p>
        {item.quote && <p className="rounded-lg bg-card px-3 py-2 text-muted-foreground">The listing says: "{item.quote}"</p>}
        {!!item.why?.length && (
          <ul className="grid gap-1">
            {item.why.map(reason => (
              <li key={reason} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {reason}
              </li>
            ))}
          </ul>
        )}
        {asking &&
          (item.askFor === "details" ? (
            <p>
              The listing also asks for your salary or notice period.{" "}
              <Link href={`/applications/${item.applicationId}`} className="underline">Add them to the email</Link> before you say yes.
            </p>
          ) : (
            <p>The listing only names this as its contact email. We'll remember your answer.</p>
          ))}
        {item.error && <p>{item.error}</p>}
        {moving && waiting ? (
          <ChangeTime item={item} rule={rule} onDone={() => setMoving(false)} />
        ) : (
          !sending && (
            <ItemActions item={item}>
              <Button asChild variant="outline" className="h-11">
                <Link href={`/applications/${item.applicationId}`}>{waiting || asking ? "Read it first" : "See email and CV"}</Link>
              </Button>
              {waiting && (
                <>
                  <Button type="button" variant="outline" className="h-11" onClick={() => setMoving(true)}>Change time</Button>
                  <Button type="button" className="h-11" onClick={() => send.mutate({ applicationId: item.applicationId, test: item.test })}>Send now</Button>
                </>
              )}
            </ItemActions>
          )
        )}
      </RowShell>
      {sending && <Flight item={item} />}
    </li>
  );
}

/** Rows in one card. The columns follow the width of the card, not of the screen. */
export const RowList = ({ children }: { children: ReactNode }) => (
  <ul className="@container divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{children}</ul>
);
