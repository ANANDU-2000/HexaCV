import { Link } from "wouter";
import type { Range } from "@/lib/adminRange";
import { trpc } from "@/lib/trpc";
import { Bars, Chart } from "./charts/Chart";
import { Funnel } from "./charts/Funnel";
import { COLORS } from "./features";
import { tabLink } from "./tabs";
import { useRange } from "./ui/address";
import { loneLink, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { RangePicker } from "./ui/filters";
import { count, money, planName, plural } from "./ui/format";
import { Empty, Failed, Loaded } from "./ui/states";
import { Views } from "./ui/Views";

const periodOf = (range: Range) => (range.days === 1 ? "day" : `${range.days} days`);

export default function Analytics() {
  const { range } = useRange();
  return (
    <>
      <RangePicker />
      {"from" in range && (
        <Views
          label="Analytics"
          views={[
            { id: "users", label: "Users", body: () => <People range={range} /> },
            { id: "revenue", label: "Revenue trend", body: () => <Revenue range={range} /> },
            { id: "funnel", label: "Funnel", body: () => <Steps range={range} /> },
          ]}
        />
      )}
    </>
  );
}

const useOverview = (range: Range) => trpc.admin.overview.useQuery({ from: range.from, to: range.to });

function People({ range }: { range: Range }) {
  const query = useOverview(range);
  const data = query.data;
  const period = periodOf(range);
  return (
    <>
      <Loaded query={query} loading="metrics">
        {data && (
          <>
            <MetricGrid>
              <Metric label="New accounts" value={count(data.users.new)} earlier={{ current: data.users.new, previous: data.previous.newUsers, period, good: "up", format: count }} />
              <Metric label="Active accounts" value={count(data.users.active)} hint="People whose latest sign-in is in these dates. One who has signed in again since is counted later instead. Earlier periods can't be counted." earlier={{ current: data.users.active, previous: null, period }} />
              <Metric label="Guest sessions" value={count(data.visitors.guestSessions)} note={`${count(data.visitors.converted)} signed up`} />
              <Metric label="Free to paid" value={data.users.freeToPaidPercent === null ? "No data yet" : `${data.users.freeToPaidPercent}%`} note={`${count(data.users.paying)} of ${count(data.users.total)} accounts have paid, all time`} />
            </MetricGrid>
            <Panel title="New accounts each day">
              <Chart label="New accounts each day" height={260} whole format={count} days={data.series.map(d => d.date)} empty="No new accounts in these dates."
                series={[{ key: "new", label: "New accounts", color: COLORS[0], values: data.series.map(d => d.newUsers) }]}
                earlier={{ label: `Previous ${period}`, days: data.series.map(d => d.previousDate), values: data.series.map(d => d.previousNewUsers) }} />
            </Panel>
          </>
        )}
      </Loaded>
      <Visitors range={range} />
    </>
  );
}

/** Google Analytics counts only people who accepted cookies, so it stays apart from our own records. */
function Visitors({ range }: { range: Range }) {
  const days = range.id === "7" ? 7 : range.id === "28" ? 28 : range.id === "90" ? 90 : null;
  const query = trpc.admin.googleReporting.useQuery({ days: days ?? 28 }, { enabled: days !== null });
  const ga = query.data?.ga4;
  return (
    <Panel title="Website visitors" about="From Google Analytics. Only people who accepted cookies are counted, so don't compare these with accounts." action={<Link href={tabLink("seo")} className={loneLink}>Marketing &amp; SEO</Link>}>
      {days === null ? (
        <p className={muted}>Shown for 7, 28 or 90 days.</p>
      ) : (
        <Loaded query={query} loading="metrics">
          {ga?.ok ? (
            <MetricGrid>
              <Metric label="Visitors" value={count(ga.summary.activeUsers)} />
              <Metric label="New visitors" value={count(ga.summary.newUsers)} />
              <Metric label="Sessions" value={count(ga.summary.sessions)} />
              <Metric label="Page views" value={count(ga.summary.pageViews)} />
            </MetricGrid>
          ) : ga ? (
            <Failed message={ga.reason} onRetry={() => void query.refetch()} busy={query.isFetching} />
          ) : (
            <Empty title="Google Analytics isn't connected">Add the property ID and the reporting service account in Settings.</Empty>
          )}
        </Loaded>
      )}
    </Panel>
  );
}

function Revenue({ range }: { range: Range }) {
  const query = useOverview(range);
  const plans = trpc.admin.paymentList.useQuery({ from: range.from, to: range.to });
  const data = query.data;
  const period = periodOf(range);
  return (
    <Loaded query={query} loading="metrics">
      {data && (
        <>
          <MetricGrid>
            <Metric label="Revenue after refunds" value={money(data.money.netPaise)} earlier={{ current: data.money.netPaise, previous: data.previous.money.netPaise, period, good: "up", format: money }} />
            <Metric label="Refunded" value={money(data.money.refundedPaise)} earlier={{ current: data.money.refundedPaise, previous: data.previous.money.refundedPaise, period, good: "down", format: money }} />
            <Metric label="Customers who paid" value={count(data.money.customers)} earlier={{ current: data.money.customers, previous: data.previous.money.customers, period, good: "up", format: count }} />
            <Metric label="Average payment" value={data.money.paid ? money(data.money.averagePaise) : "—"} note={plural(data.money.paid, "successful payment")} />
          </MetricGrid>
          <Panel title="Revenue each day" about="Confirmed payments less refunds, by the day the order was made. A refund lowers the day of its order.">
            <Chart label="Revenue each day" height={260} format={money} days={data.series.map(d => d.date)} empty="No confirmed payments in these dates."
              series={[{ key: "net", label: "Revenue", color: COLORS[0], values: data.series.map(d => d.netPaise) }]}
              earlier={{ label: `Previous ${period}`, days: data.series.map(d => d.previousDate), values: data.series.map(d => d.previousNetPaise) }} />
          </Panel>
          <Panel title="Revenue by pass">
            <Loaded query={plans}>
              {plans.data?.byPlan.some(plan => plan.paid) ? (
                <Bars label="Revenue by pass" format={money} rows={plans.data.byPlan.filter(plan => plan.paid).map(plan => ({ name: planName(plan.tier), value: plan.netPaise, note: plural(plan.paid, "payment") }))} />
              ) : (
                <Empty title="No payments in these dates">Pick a longer period.</Empty>
              )}
            </Loaded>
          </Panel>
        </>
      )}
    </Loaded>
  );
}

function Steps({ range }: { range: Range }) {
  const query = useOverview(range);
  const data = query.data;
  return (
    <Panel title="From sign-up to payment" about="People who signed up in these dates, and the share who did each step in the same dates. Steps can be skipped or done in another order, so a later step can be higher than the one before.">
      <Loaded query={query}>
        {data && (data.users.new ? <Funnel steps={data.funnel} detail /> : <Empty title="No new accounts in these dates">Pick a longer period to see where people stop.</Empty>)}
      </Loaded>
    </Panel>
  );
}
