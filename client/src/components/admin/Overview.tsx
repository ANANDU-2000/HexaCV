import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { SkeletonStats } from "@/shared/ui/DynamicLoader";
import { Input } from "@/shared/ui/input";
import { Card, money, muted, Stat, State, when } from "./parts";

const RANGES = [
  { id: "today", label: "Today", days: 1 },
  { id: "7", label: "7D", days: 7 },
  { id: "30", label: "30D", days: 30 },
  { id: "90", label: "90D", days: 90 },
  { id: "custom", label: "Custom", days: 0 },
] as const;

const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function Overview() {
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("30");
  const [start, setStart] = useState(() => day(new Date(Date.now() - 29 * 86_400_000)));
  const [end, setEnd] = useState(() => day(new Date()));

  const input = useMemo(() => {
    const days = RANGES.find(r => r.id === range)!.days;
    const last = range === "custom" ? new Date(`${end}T23:59:59.999`) : new Date(new Date().setHours(23, 59, 59, 999));
    const first = range === "custom" ? new Date(`${start}T00:00:00`) : new Date(new Date().setHours(0, 0, 0, 0));
    if (range !== "custom") first.setDate(first.getDate() - (days - 1));
    if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime()) || first > last) return null;
    return { from: first.toISOString(), to: last.toISOString() };
  }, [range, start, end]);

  const alerts = (trpc.admin.health.useQuery().data ?? []).filter(check => check.state !== "ok");
  const query = trpc.admin.overview.useQuery(input!, { enabled: Boolean(input) });
  const data = query.data;
  const top = data?.funnel[0]?.users ?? 0;

  return (
    <div className="space-y-5">
      {alerts.length > 0 && (
        <section aria-label="Needs attention" className="hx-card border border-border-subtle bg-card p-4">
          <h2 className="text-sm font-semibold text-foreground">Needs attention ({alerts.length})</h2>
          <ul className="mt-2 space-y-1">
            {alerts.map(alert => (
              <li key={alert.name} className="text-[13px] text-muted-foreground">
                <span className={`font-semibold ${alert.state === "fail" ? "text-destructive" : "text-foreground"}`}>{alert.name}: </span>
                {alert.detail}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Apple segmented pill control */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div
          className="inline-flex rounded-full border border-border-subtle bg-muted p-1"
          role="group"
          aria-label="Date range"
        >
          {RANGES.map(r => {
            const active = range === r.id;
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(r.id)}
                className={`rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px] font-medium ${
                  active
                    ? "bg-card text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
        {range === "custom" && (
          <div className="hx-panel-in flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium text-muted-foreground">
              From
              <Input type="date" value={start} max={end} onChange={e => setStart(e.target.value)} className="mt-1 h-9 rounded-xl" />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              To
              <Input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} className="mt-1 h-9 rounded-xl" />
            </label>
          </div>
        )}
      </div>

      {!input ? (
        <p className={muted}>Pick a start date on or before the end date.</p>
      ) : (
        <State query={query} skeleton={<SkeletonStats count={8} />}>
          {data && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Registered users" value={data.users.total} note={`${data.users.suspended} suspended`} />
                <Stat label="New users" value={data.users.new} tone="primary" />
                <Stat label="Active users" value={data.users.active} note="Signed in in range" />
                <Stat label="Guest sessions" value={data.visitors.guestSessions} note={`${data.visitors.converted} signed up`} />
                <Stat
                  label="Revenue"
                  value={money(data.payments.revenuePaise)}
                  tone="success"
                  note={`${data.payments.refunded} refunded (${money(data.payments.refundedPaise)})`}
                />
                <Stat label="Payments" value={data.payments.successful} note={`${data.payments.failed} failed of ${data.payments.started}`} />
                <Stat label="Free → paid" value={`${data.users.freeToPaidPercent}%`} note={`${data.users.paying} paying all time`} />
                <Stat label="AI cost (est.)" value={`$${data.ai.spendUsd.toFixed(data.ai.spendUsd < 1 ? 4 : 2)}`} note={`${data.ai.calls} API calls`} />
                <Stat label="Resumes added" value={data.activity.resumes} />
                <Stat label="Applications started" value={data.activity.applications} note={`${data.activity.applied} marked applied`} />
                <Stat label="Jobs saved" value={data.activity.savedJobs} />
                <Stat
                  label="Open jobs"
                  value={data.jobs.open.toLocaleString("en-IN")}
                  note={`Refreshed ${when(data.jobs.refreshedAt)}`}
                />
              </div>

              <Card
                title="Where new users stop"
                description="Share of accounts created in this period that reached each step."
              >
                {top === 0 ? (
                  <p className={muted}>No accounts were created in this range.</p>
                ) : (
                  <ol className="space-y-4">
                    {data.funnel.map(step => {
                      const pct = Math.round((step.users / top) * 100);
                      return (
                        <li key={step.step}>
                          <div className="flex justify-between gap-3 text-sm">
                            <span className="font-medium text-foreground">{step.step}</span>
                            <span className="font-mono text-[13px] text-muted-foreground tabular-nums">
                              {step.users} · {pct}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                            <div
                              className="h-2 rounded-full bg-primary transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Card>
            </>
          )}
        </State>
      )}
    </div>
  );
}
