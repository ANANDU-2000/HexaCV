import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisTicks, labelledDays } from "@/lib/adminChart";
import { shortDay } from "../ui/format";

export type Series = { key: string; label: string; color: string; values: number[] };

type Props = {
  /** Said by a screen reader in place of the drawing. */
  label: string;
  days: string[];
  series: Series[];
  kind?: "line" | "bars";
  format: (value: number) => string;
  /** Shorter form for the axis. */
  axis?: (value: number, step: number) => string;
  /** The equal period before, drawn dashed. */
  earlier?: { label: string; days: string[]; values: number[] };
  /** Counts of things, so the axis has no fractions. */
  whole?: boolean;
  height?: number;
  empty?: string;
};

const TOP = 10;
const BOTTOM = 26;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    setWidth(Math.floor(box.clientWidth));
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Values by day as lines or stacked bars, with a pointer, touch and keyboard reading, and a table of the same numbers. */
export function Chart({ label, days, series, kind = "line", format, axis = format, earlier, whole = false, height: wanted = 220, empty = "Nothing in these dates." }: Props) {
  const [ref, width] = useWidth();
  // Short on a phone so the next one shows, taller where the line would look flat.
  const height = width < 420 ? Math.min(wanted, 200) : width > 900 ? wanted + 40 : wanted;
  const [at, setAt] = useState<number | null>(null);
  const help = useId();
  const stacked = kind === "bars";
  const totals = days.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0));
  const largest = Math.max(0, ...(stacked ? totals : series.flatMap(s => s.values)), ...(earlier?.values ?? []));
  const nothing = largest === 0;
  const ticks = axisTicks(largest, whole);
  const top = ticks[ticks.length - 1]!;
  const left = Math.max(28, ...ticks.map(t => axis(t, ticks[1]!).length * 6.6 + 10));
  const plotW = Math.max(0, width - left - 8);
  const plotH = height - TOP - BOTTOM;
  const slot = plotW / days.length;
  const x = (i: number) => left + slot * (i + 0.5);
  const y = (value: number) => TOP + plotH - (value / top) * plotH;
  const line = (values: number[]) => values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const barW = Math.min(24, Math.max(1, slot * 0.68));
  const named = labelledDays(days.length, Math.max(1, Math.floor(plotW / 64)));
  const active = at !== null && at < days.length ? at : null;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    if (!slot) return;
    const from = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
    setAt(Math.min(days.length - 1, Math.max(0, Math.floor(from / slot))));
  };
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === "Escape") setAt(null);
    if (!step) return;
    event.preventDefault();
    setAt(Math.min(days.length - 1, Math.max(0, (active ?? (step > 0 ? -1 : days.length)) + step)));
  };
  const legend = series.length + (earlier ? 1 : 0) > 1;

  return (
    <div className="min-w-0">
      {legend && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map(s => (
            <li key={s.key} className="flex min-w-0 items-center gap-1.5">
              <span className={stacked ? "size-2.5 shrink-0 rounded-[3px]" : "h-0.5 w-4 shrink-0 rounded-full"} style={{ background: s.color }} aria-hidden />
              <span className="min-w-0 [overflow-wrap:anywhere]">{s.label}</span>
            </li>
          ))}
          {earlier && (
            <li className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden />
              {earlier.label}
            </li>
          )}
        </ul>
      )}
      <div
        ref={ref}
        className="relative rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ height, touchAction: "pan-y" }}
        role="img"
        aria-label={`${label}. ${nothing ? empty : "The same numbers are in the table below."}`}
        aria-describedby={nothing ? undefined : help}
        tabIndex={nothing ? undefined : 0}
        onPointerMove={nothing ? undefined : point}
        onPointerDown={nothing ? undefined : point}
        onPointerLeave={event => event.pointerType === "mouse" && setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={nothing ? undefined : keys}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="block">
            {(nothing ? [0] : ticks).map(t => (
              <g key={t}>
                <line x1={left} x2={width - 8} y1={y(t)} y2={y(t)} stroke="var(--border-subtle)" />
                <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)" className="tabular-nums">{axis(t, ticks[1]!)}</text>
              </g>
            ))}
            {named.map(i => (
              <text key={i} x={Math.min(x(i), width - 20)} y={height - 6} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">{shortDay(days[i]!)}</text>
            ))}
            {!nothing && active !== null && (
              stacked
                ? <rect x={left + slot * active} y={TOP} width={slot} height={plotH} fill="var(--muted)" />
                : <line x1={x(active)} x2={x(active)} y1={TOP} y2={TOP + plotH} stroke="var(--input)" />
            )}
            {!nothing && !stacked && series.length === 1 && days.length > 1 && (
              <path d={`${line(series[0]!.values)}L${x(days.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={series[0]!.color} opacity={0.1} />
            )}
            {!nothing && earlier && days.length > 1 && (
              <path d={line(earlier.values)} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="5 4" strokeLinejoin="round" />
            )}
            {!nothing && !stacked && series.map(s => (
              <path key={s.key} d={line(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {!nothing && !stacked && (active !== null || days.length === 1) && series.map(s => (
              <circle key={s.key} cx={x(active ?? 0)} cy={y(s.values[active ?? 0] ?? 0)} r={4.5} fill={s.color} stroke="var(--card)" strokeWidth={2} />
            ))}
            {!nothing && stacked && days.map((day, i) => <Stack key={day} x={x(i) - barW / 2} width={barW} y={y} index={i} series={series} />)}
          </svg>
        )}
        {nothing && width > 0 && (
          <p className="absolute inset-x-0 top-[38%] text-center text-[13px] text-muted-foreground">{empty}</p>
        )}
        {active !== null && !nothing && (
          <div
            className="pointer-events-none absolute top-0 z-10 w-max rounded-[10px] border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-float"
            style={{ maxWidth: Math.min(240, Math.max(x(active), width - x(active)) - 12), ...(x(active) > width / 2 ? { right: width - x(active) + 12 } : { left: x(active) + 12 }) }}
          >
            <p className="font-semibold">{shortDay(days[active]!)}</p>
            <ul className="mt-1 space-y-0.5">
              {series.filter(s => series.length <= 2 || s.values[active]).map(s => (
                <li key={s.key} className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-[2px]" style={{ background: s.color }} />
                  <span className="min-w-0 flex-1 text-muted-foreground [overflow-wrap:anywhere]">{s.label}</span>
                  <span className="font-medium tabular-nums">{format(s.values[active] ?? 0)}</span>
                </li>
              ))}
              {stacked && series.length > 2 && (
                <li className="flex justify-between gap-3 border-t border-border-subtle pt-1"><span className="text-muted-foreground">Total</span><span className="font-medium tabular-nums">{format(totals[active]!)}</span></li>
              )}
              {earlier && (
                <li className="flex justify-between gap-3 text-muted-foreground">
                  <span>{shortDay(earlier.days[active]!)}</span>
                  <span className="tabular-nums">{format(earlier.values[active] ?? 0)}</span>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      {!nothing && (
        <>
          <p id={help} className="sr-only">Use the left and right arrow keys to read each day.</p>
          <details className="mt-1 text-[13px]">
            <summary className="inline-flex min-h-7 cursor-pointer items-center rounded-md text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">Show as a table</summary>
            <div className="mt-2 max-h-64 overflow-auto rounded-[10px] border border-border-subtle" tabIndex={0} role="region" aria-label={`${label}, as a table`}>
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted text-left text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-1.5 font-medium">Day</th>
                    {series.map(s => <th key={s.key} scope="col" className="px-3 py-1.5 text-right font-medium">{s.label}</th>)}
                    {earlier && <th scope="col" className="px-3 py-1.5 text-right font-medium">{earlier.label}</th>}
                  </tr>
                </thead>
                <tbody>
                  {days.map((day, i) => (
                    <tr key={day} className="border-t border-border-subtle">
                      <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-normal">{shortDay(day)}</th>
                      {series.map(s => <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">{format(s.values[i] ?? 0)}</td>)}
                      {earlier && <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">{format(earlier.values[i] ?? 0)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </div>
  );
}

/** One day's bar. Parts are kept apart by a gap, and only the top one has round corners. */
function Stack({ x, width, y, index, series }: { x: number; width: number; y: (value: number) => number; index: number; series: Series[] }) {
  const parts = series.filter(s => (s.values[index] ?? 0) > 0);
  let base = 0;
  return (
    <>
      {parts.map((s, i) => {
        const bottom = y(base);
        base += s.values[index]!;
        const topEdge = y(base);
        const gap = i ? 2 : 0;
        const h = Math.max(1, bottom - topEdge - gap);
        const r = i === parts.length - 1 ? Math.min(4, width / 2, h) : 0;
        return (
          <path
            key={s.key}
            fill={s.color}
            d={`M${x},${topEdge + h}V${topEdge + r}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}V${topEdge + h}Z`}
          />
        );
      })}
    </>
  );
}

/** Amounts by name, longest first. One colour, because length already says it. */
export function Bars({ label, rows, format, note }: { label: string; rows: { name: string; value: number; note?: string }[]; format: (value: number) => string; note?: string }) {
  const largest = Math.max(0, ...rows.map(row => row.value));
  return (
    <>
      <ul aria-label={label} className="space-y-3">
        {rows.map(row => (
          <li key={row.name}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0 font-medium text-foreground [overflow-wrap:anywhere]">{row.name}</span>
              <span className="shrink-0 tabular-nums text-foreground">{format(row.value)}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
              <div className="h-full rounded-full bg-chart-1" style={{ width: `${largest ? (row.value / largest) * 100 : 0}%` }} />
            </div>
            {row.note && <p className="mt-1 text-xs text-muted-foreground">{row.note}</p>}
          </li>
        ))}
      </ul>
      {note && <p className="mt-3 text-xs text-muted-foreground">{note}</p>}
    </>
  );
}
