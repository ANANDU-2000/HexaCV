import { funnelSteps } from "@shared/adminMetrics";
import { count, plural } from "../ui/format";

const pct = (value: number | null) => (value === null ? "—" : `${value.toLocaleString("en-IN")}%`);

/** What share of the accounts made in the period did each step. */
export function Funnel({ steps, detail }: { steps: { step: string; users: number }[]; detail?: boolean }) {
  return (
    <ol className="space-y-3">
      {funnelSteps(steps).map((step, i) => (
        <li key={step.step}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 font-medium text-foreground">{step.step}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              <span className="font-semibold text-foreground">{count(step.users)}</span> · {pct(step.ofFirst)}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-chart-1" style={{ width: `${step.ofFirst ?? 0}%` }} />
          </div>
          {detail && i > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              {step.fromPrevious === null
                ? "Nobody did the step before."
                : `${pct(step.fromPrevious)} of the step before. ${step.lost ? `${plural(step.lost, "person", "people")} fewer (${pct(step.lostPercent)}).` : "No drop."}`}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
