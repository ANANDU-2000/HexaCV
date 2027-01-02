import { ArrowDown, ArrowUp, Info, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { percentChange } from "@shared/adminMetrics";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";

export const muted = "text-[13px] text-muted-foreground";

/** A link on a line of its own, tall enough for a finger. */
export const loneLink =
  "inline-flex items-center gap-1 rounded-md text-[13px] font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11";

/** For a menu: rows tall enough for a finger. */
export const touchMenu = "pointer-coarse:[&_[role=menuitem]]:min-h-11";

/** An email in a narrow space goes to a second line after the @, not in the middle of a word. */
export function Mail({ children }: { children?: string | null }) {
  if (!children) return null;
  const at = children.lastIndexOf("@") + 1;
  return <>{children.slice(0, at)}<wbr />{children.slice(at)}</>;
}

/** One bordered part of a page. */
export function Panel({
  title,
  about,
  action,
  children,
  className,
  flush,
}: {
  title?: string;
  about?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** For a table that runs to the edges. */
  flush?: boolean;
}) {
  return (
    <section aria-label={title} className={cn("min-w-0 rounded-[16px] border border-border-subtle bg-card", className)}>
      {(title || action) && (
        <div className={cn("flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5", flush && "pb-4")}>
          <div className="min-w-0 max-w-[68ch]">
            {title && <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>}
            {about && <p className={`mt-0.5 ${muted}`}>{about}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

/** Explains a number. Opens on focus and tap as well as hover. */
export function Hint({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`About ${label}`}
          // A press would close it, and a finger has no hover to open it with.
          onPointerDown={event => event.preventDefault()}
          onClick={event => {
            event.preventDefault();
            setOpen(true);
          }}
          className="relative -m-1.5 grid size-7 pointer-coarse:after:absolute pointer-coarse:after:-inset-2 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Info className="size-3.5" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{children}</TooltipContent>
    </Tooltip>
  );
}

export type Earlier = {
  current: number;
  /** Null when this can't be compared. */
  previous: number | null;
  /** "7 days", read after "previous". */
  period: string;
  format?: (value: number) => string;
  /** Which way is good news. Left out when neither is. */
  good?: "up" | "down";
};

/** How a number moved. A percentage is shown only when there was something to compare with. */
export function Change({ current, previous, period, format = String, good }: Earlier) {
  if (previous === null) return <span className="text-xs text-muted-foreground">Not comparable</span>;
  const percent = percentChange(current, previous);
  if (percent === null) {
    return (
      <span className="text-xs text-muted-foreground">
        {current === 0 ? "None before either" : `None in the previous ${period}`}
      </span>
    );
  }
  const Arrow = percent > 0 ? ArrowUp : ArrowDown;
  const tone =
    percent === 0 || !good ? "text-foreground" : (percent > 0) === (good === "up") ? "text-success" : "text-destructive";
  return (
    <span className="text-xs text-muted-foreground">
      <span className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${tone}`}>
        {percent !== 0 && <Arrow className="size-3" aria-hidden />}
        {percent === 0 ? "No change" : `${percent > 0 ? "Up" : "Down"} ${Math.abs(percent).toLocaleString("en-IN")}%`}
      </span>{" "}
      from {format(previous)}
    </span>
  );
}

export function MetricGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 min-[2400px]:has-[>:nth-child(5)]:grid-cols-8", className)}>{children}</div>;
}

export function Metric({
  label,
  value,
  note,
  hint,
  icon: Icon,
  earlier,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  earlier?: Earlier;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-[16px] border border-border-subtle bg-card p-3 sm:p-4">
      <div className="flex items-start gap-2">
        {Icon && <Icon className="mt-0.5 hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />}
        <p className="min-w-0 flex-1 text-[13px] font-medium leading-5 text-muted-foreground">{label}</p>
        {hint && <Hint label={label}>{hint}</Hint>}
      </div>
      <p className="mt-2 break-words text-[22px] font-semibold max-[359px]:text-xl leading-7 tracking-[-0.02em] text-foreground sm:text-[26px] sm:leading-8">{value}</p>
      <div className="mt-1 space-y-0.5">
        {earlier && <p className="leading-[1.125rem]"><Change {...earlier} /></p>}
        {note && <p className="text-xs leading-snug text-muted-foreground [overflow-wrap:anywhere]">{note}</p>}
      </div>
    </div>
  );
}

/** A limit and how much of it is used. Changes colour near the end, and says so. */
export function Meter({ label, used, limit, text }: { label: string; used: number; limit: number; text: string }) {
  const percent = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const tone = percent >= 100 ? "bg-destructive" : percent >= 80 ? "bg-warning" : "bg-primary";
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-3 text-[13px]">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {text}
          {percent >= 100 ? " · limit reached" : percent >= 80 ? " · near the limit" : ""}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={text}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** Names and values, side by side from a tablet up. */
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-border-subtle text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="grid gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="min-w-0 text-foreground [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
