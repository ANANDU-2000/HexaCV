import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Block, money, muted, Stat, State, Stats, when } from "./parts";

const RANGES = [
  { id: "today", label: "Today", days: 1 },
  { id: "7", label: "7 days", days: 7 },
  { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 },
  { id: "custom", label: "Custom", days: 0 },
] as const;

const day = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function Overview() {
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("30");
  const [start, setStart] = useState(() =>
    day(new Date(Date.now() - 29 * 86_400_000))
  );
  const [end, setEnd] = useState(() => day(new Date()));

  // Whole days on the viewer's clock.
  const input = useMemo(() => {
    const days = RANGES.find(r => r.id === range)!.days;
    const last =
      range === "custom"
        ? new Date(`${end}T23:59:59.999`)
        : new Date(new Date().setHours(23, 59, 59, 999));
    const first =
      range === "custom"
        ? new Date(`${start}T00:00:00`)
        : new Date(new Date().setHours(0, 0, 0, 0));
    if (range !== "custom") first.setDate(first.getDate() - (days - 1));
    if (
      Number.isNaN(first.getTime()) ||
      Number.isNaN(last.getTime()) ||
      first > last
    )
      return null;
    return { from: first.toISOString(), to: last.toISOString() };
  }, [range, start, end]);

  const query = trpc.admin.overview.useQuery(input!, {
    enabled: Boolean(input),
  });
  const data = query.data;
  const top = data?.funnel[0]?.users ?? 0;

  return (
    <div className="space-y-8">
      <div
        className="flex flex-wrap items-end gap-2"
        role="group"
        aria-label="Date range"
      >
        {RANGES.map(r => (
          <Button
            key={r.id}
            type="button"
            variant="outline"
            aria-pressed={range === r.id}
            className="h-11 aria-pressed:border-primary aria-pressed:bg-accent-soft aria-pressed:text-primary"
            onClick={() => setRange(r.id)}
          >
            {r.label}
          </Button>
        ))}
        {range === "custom" && (
          <>
            <label className="text-sm font-medium">
              From
              <Input
                type="date"
                value={start}
                max={end}
                onChange={e => setStart(e.target.value)}
                className="mt-1 min-h-11"
              />
            </label>
            <label className="text-sm font-medium">
              To
              <Input
                type="date"
                value={end}
                min={start}
                onChange={e => setEnd(e.target.value)}
                className="mt-1 min-h-11"
              />
            </label>
          </>
        )}
      </div>
      {!input ? (
        <p className={muted}>Pick a start date on or before the end date.</p>
      ) : (
        <State query={query}>
          {data && (
            <>
              <Stats>
                <Stat
                  label="Registered users"
                  value={data.users.total}
                  note={`${data.users.suspended} suspended`}
                />
                <Stat label="New users" value={data.users.new} />
                <Stat
                  label="Active users"
                  value={data.users.active}
                  note="Signed in since the start date"
                />
                <Stat
                  label="Guest sessions"
                  value={data.visitors.guestSessions}
                  note={`${data.visitors.converted} went on to sign up`}
                />
                <Stat
                  label="Revenue"
                  value={money(data.payments.revenuePaise)}
                  note={`${data.payments.refunded} refunded, ${money(data.payments.refundedPaise)}`}
                />
                <Stat
                  label="Payments"
                  value={data.payments.successful}
                  note={`${data.payments.failed} failed of ${data.payments.started} started`}
                />
                <Stat
                  label="Free to paid"
                  value={`${data.users.freeToPaidPercent}%`}
                  note={`${data.users.paying} users have paid, all time`}
                />
                <Stat
                  label="AI cost (estimate)"
                  value={`$${data.ai.spendUsd.toFixed(data.ai.spendUsd < 1 ? 4 : 2)}`}
                  note={`${data.ai.calls} calls`}
                />
                <Stat label="Resumes added" value={data.activity.resumes} />
                <Stat
                  label="Applications started"
                  value={data.activity.applications}
                  note={`${data.activity.applied} marked applied`}
                />
                <Stat label="Jobs saved" value={data.activity.savedJobs} />
                <Stat
                  label="Open jobs"
                  value={data.jobs.open.toLocaleString("en-IN")}
                  note={`Last refresh: ${when(data.jobs.refreshedAt)}. ${data.jobs.searchRequestsThisMonth} JSearch requests this month`}
                />
              </Stats>
              <div className="mt-8">
                <Block title="Where new users stop">
                  {top === 0 ? (
                    <p className={muted}>
                      No accounts were created in this range.
                    </p>
                  ) : (
                    <ol className="max-w-2xl space-y-3">
                      {data.funnel.map(step => (
                        <li key={step.step}>
                          <div className="flex justify-between gap-3 text-sm">
                            <span>{step.step}</span>
                            <span className="tabular-nums">
                              {step.users} (
                              {Math.round((step.users / top) * 100)}%)
                            </span>
                          </div>
                          <div
                            className="mt-1 h-2 rounded-full bg-muted"
                            aria-hidden="true"
                          >
                            <div
                              className="h-2 rounded-full bg-primary"
                              style={{ width: `${(step.users / top) * 100}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">
                    Share of accounts created in this range that did each step.
                    People can do steps in any order. Visits before sign-up,
                    countries and devices are in Google Analytics.
                  </p>
                </Block>
              </div>
            </>
          )}
        </State>
      )}
    </div>
  );
}
