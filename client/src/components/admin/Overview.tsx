import { Activity, Bot, CreditCard, IndianRupee, Sparkles, UserPlus, Users, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import type { Range } from "@/lib/adminRange";
import { istDay } from "@shared/adminMetrics";
import { Chart } from "./charts/Chart";
import { Funnel } from "./charts/Funnel";
import { actionName, COLORS } from "./features";
import { tabLink, type AdminTab } from "./tabs";
import { useRange } from "./ui/address";
import { Mail, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { RangePicker } from "./ui/filters";
import { count, money, planName, plural, usd, usdAxis, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Status } from "./ui/Status";
import { useHealth } from "./ui/useHealth";

export default function Overview() {
  const { range } = useRange();
  return (
    <>
      <RangePicker />
      {"from" in range && <Numbers range={range} />}
      <div className="grid gap-4 lg:grid-cols-2 min-[2400px]:grid-cols-4">
        <HealthFeed />
        <Tickets />
        <NewUsers />
        <NewPayments />
      </div>
      <AdminActivity />
    </>
  );
}

const More = ({ tab, params, children }: { tab: AdminTab; params?: Record<string, string>; children: ReactNode }) => (
  <Link href={tabLink(tab, params)} className="inline-flex min-h-7 shrink-0 items-center rounded-md text-[13px] font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-end">
    {children}
  </Link>
);

function Numbers({ range }: { range: Range }) {
  const query = trpc.admin.overview.useQuery({ from: range.from, to: range.to });
  const data = query.data;
  const period = range.days === 1 ? "day" : `${range.days} days`;
  const dates = { range: range.id, ...(range.id === "custom" ? { start: range.start, end: range.end } : {}) };
  return (
    <Loaded query={query} loading="metrics">
      {data && (() => {
        const { money: cash, previous, series, users, ai } = data;
        const days = series.map(day => day.date);
        const before = { label: `Previous ${period}`, days: series.map(day => day.previousDate) };
        return (
          <>
            <MetricGrid>
              <Metric icon={Users} label="Total users" value={count(users.total)} earlier={{ current: users.total, previous: previous.totalUsers, period, good: "up", format: count }} note={users.suspended > 0 ? `${count(users.suspended)} suspended` : undefined} />
              <Metric icon={Activity} label="Active users" value={count(users.active)} hint="People whose latest sign-in is in these dates. One who has signed in again since is counted later instead. Only the latest sign-in is saved, so earlier periods can't be counted." earlier={{ current: users.active, previous: null, period }} />
              <Metric icon={UserPlus} label="New registrations" value={count(users.new)} earlier={{ current: users.new, previous: previous.newUsers, period, good: "up", format: count }} />
              <Metric icon={Wallet} label="Paying customers" value={count(cash.customers)} hint="Different people who paid in these dates, counted by order date." earlier={{ current: cash.customers, previous: previous.money.customers, period, good: "up", format: count }} note={`${count(users.paying)} of all time`} />
              <Metric icon={IndianRupee} label="Verified revenue" value={money(cash.netPaise)} hint="Payments Razorpay confirmed, less refunds. Counted by order date." earlier={{ current: cash.netPaise, previous: previous.money.netPaise, period, good: "up", format: money }} note={cash.refunded ? `${money(cash.refundedPaise)} refunded` : undefined} />
              <Metric icon={CreditCard} label="Successful payments" value={count(cash.paid)} earlier={{ current: cash.paid, previous: previous.money.paid, period, good: "up", format: count }} note={cash.successPercent === null ? "No finished checkout" : `${cash.successPercent}% of finished checkouts`} />
              <Metric icon={Sparkles} label="AI spend (estimate)" value={usd(ai.spendUsd)} hint="Estimated from token prices. Each day is a UTC day." earlier={{ current: ai.spendUsd, previous: previous.ai?.spendUsd ?? null, period, format: usd }} />
              <Metric icon={Bot} label="AI requests" value={count(ai.calls)} hint="Calls to AI models. Each day is a UTC day." earlier={{ current: ai.calls, previous: previous.ai?.calls ?? null, period, format: count }} />
            </MetricGrid>
            <div className="grid gap-4 lg:grid-cols-2 min-[1800px]:grid-cols-3">
              <Panel title="Registrations" about="New accounts each day." action={<More tab="analytics" params={dates}>Analytics</More>}>
                <Chart label="New accounts each day" days={days} whole format={count} empty="No new accounts in these dates."
                  series={[{ key: "new", label: "New accounts", color: COLORS[0], values: series.map(d => d.newUsers) }]}
                  earlier={{ ...before, values: series.map(d => d.previousNewUsers) }} />
              </Panel>
              <Panel title="Revenue" about="Confirmed payments less refunds, by order date." action={<More tab="payments" params={dates}>Revenue</More>}>
                <Chart label="Revenue each day" days={days} format={money} empty="No confirmed payments in these dates."
                  series={[{ key: "net", label: "Revenue", color: COLORS[0], values: series.map(d => d.netPaise) }]}
                  earlier={{ ...before, values: series.map(d => d.previousNetPaise) }} />
              </Panel>
              <Panel title="AI spend" about="Estimated cost each UTC day." action={<More tab="ai">AI</More>}>
                <Chart label="Estimated AI cost each day" days={days} format={usd} axis={usdAxis} empty="No AI spend in these dates."
                  series={[{ key: "spend", label: "AI spend", color: COLORS[0], values: series.map(d => d.aiSpendUsd) }]} />
              </Panel>
              <Panel title="Payment results" about="Finished checkouts each day. Ones nobody finished are left out.">
                <Chart kind="bars" label="Successful and failed payments each day" days={days} whole format={count} empty="No finished checkouts in these dates."
                  series={[
                    { key: "paid", label: "Successful", color: COLORS[0], values: series.map(d => d.paid) },
                    { key: "failed", label: "Failed", color: COLORS[2], values: series.map(d => d.failed) },
                  ]} />
              </Panel>
              <Panel title="Acquisition funnel" about="What people who signed up in these dates did, in the same dates." action={<More tab="analytics" params={{ ...dates, view: "funnel" }}>Drop-off</More>}>
                {users.new === 0 ? <Empty title="No new accounts">Pick a longer period to see what new people do.</Empty> : <Funnel steps={data.funnel} />}
              </Panel>
              <Panel title="Engagement" about="What people made each day." action={<More tab="product" params={dates}>Product</More>}>
                <Chart label="Product activity each day" days={days} whole format={count} empty="No activity in these dates."
                  series={[
                    { key: "resumes", label: "CVs added", color: COLORS[0], values: series.map(d => d.resumes) },
                    { key: "saved", label: "Jobs saved", color: COLORS[1], values: series.map(d => d.savedJobs) },
                    { key: "applications", label: "Applications started", color: COLORS[2], values: series.map(d => d.applications) },
                    { key: "applied", label: "Marked applied", color: COLORS[3], values: series.map(d => d.applied) },
                  ]} />
              </Panel>
            </div>
          </>
        );
      })()}
    </Loaded>
  );
}

function Feed({ rows }: { rows: { id: string; to: string; title: ReactNode; sub: ReactNode; side: ReactNode }[] }) {
  return (
    <ul className="divide-y divide-border-subtle border-t border-border-subtle">
      {rows.map(row => (
        <li key={row.id}>
          <Link href={row.to} className="flex items-center justify-between gap-3 px-4 py-2.5 no-underline outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
            <span className="min-w-0">
              <span className="line-clamp-2 text-sm font-medium text-foreground [overflow-wrap:anywhere]">{row.title}</span>
              <span className="line-clamp-2 text-[13px] text-muted-foreground [overflow-wrap:anywhere]">{row.sub}</span>
            </span>
            <span className="shrink-0 text-right">{row.side}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function HealthFeed() {
  const query = useHealth();
  const checks = query.data ?? [];
  const ai = checks.find(check => check.name === "AI provider");
  const other = checks.filter(check => check.state !== "ok" && check !== ai);
  return (
    <Panel flush title="Platform health" about={checks.length ? `${checks.filter(c => c.state === "ok").length} of ${checks.length} checks are working.` : undefined} action={<More tab="health">All checks</More>}>
      <Loaded query={query}>
        {ai && <Feed rows={[ai, ...other].slice(0, 6).map(check => ({ id: check.name, to: tabLink("health"), title: check.name, sub: check.detail, side: <Status of={check.state} /> }))} />}
        {other.length > 5 && <p className={`border-t border-border-subtle px-5 py-3 ${muted}`}>{other.length - 5} more to check.</p>}
      </Loaded>
    </Panel>
  );
}

function Tickets() {
  const query = trpc.admin.tickets.useQuery(undefined, { staleTime: 60_000 });
  const open = (query.data ?? []).filter(ticket => ticket.status !== "resolved");
  return (
    <Panel flush title="Open requests" about={query.data && plural(open.length, "request") + " not resolved."} action={<More tab="support">Support</More>}>
      <Loaded query={query}>
        {open.length ? (
          <Feed rows={open.slice(0, 5).map(ticket => ({ id: ticket.id, to: tabLink("support", { open: ticket.id }), title: ticket.title, sub: `${ticket.name || ticket.email || ticket.userId} · ${when(ticket.createdAt)}`, side: <Status of={ticket.status} /> }))} />
        ) : (
          <Empty title="Nobody is waiting">New support requests appear here.</Empty>
        )}
      </Loaded>
    </Panel>
  );
}

function NewUsers() {
  const query = trpc.admin.userList.useQuery({});
  const users = (query.data?.users ?? []).slice(0, 5);
  return (
    <Panel flush title="Newest users" action={<More tab="users">All users</More>}>
      <Loaded query={query}>
        {users.length ? (
          <Feed rows={users.map(user => ({ id: user.id, to: tabLink("users", { user: user.id }), title: user.name || "No name", sub: <Mail>{user.email ?? user.id}</Mail>, side: <span className="text-xs text-muted-foreground">{planName(user.plan)}<br />{when(user.createdAt)}</span> }))} />
        ) : (
          <Empty title="No accounts yet" />
        )}
      </Loaded>
    </Panel>
  );
}

function NewPayments() {
  const query = trpc.admin.paymentList.useQuery({});
  const payments = (query.data?.payments ?? []).slice(0, 5);
  return (
    <Panel flush title="Latest checkouts" action={<More tab="payments">All checkouts</More>}>
      <Loaded query={query}>
        {payments.length ? (
          <Feed rows={payments.map(order => ({ id: order.id, to: tabLink("payments", { range: "custom", start: istDay(new Date(order.createdAt)), end: istDay(new Date(order.createdAt)), open: order.id }), title: `${money(order.amountPaise)} · ${planName(order.tier)}`, sub: `${order.name || order.email || order.userId} · ${when(order.createdAt)}`, side: <Status of={order.status} /> }))} />
        ) : (
          <Empty title="No checkouts yet">They appear here as soon as someone opens a payment.</Empty>
        )}
      </Loaded>
    </Panel>
  );
}

function AdminActivity() {
  const query = trpc.admin.auditList.useQuery({});
  const entries = (query.data?.entries ?? []).slice(0, 5);
  return (
    <Panel flush title="Admin activity" action={<More tab="audit">Audit log</More>}>
      <Loaded query={query}>
        {entries.length ? (
          <Feed rows={entries.map(entry => ({ id: String(entry.id), to: tabLink("audit"), title: actionName(entry.action), sub: `${entry.actor} on ${entry.target}`, side: <span className="text-xs text-muted-foreground">{when(entry.createdAt)}</span> }))} />
        ) : (
          <Empty title="Nothing logged yet">Changes admins make are listed here.</Empty>
        )}
      </Loaded>
    </Panel>
  );
}
