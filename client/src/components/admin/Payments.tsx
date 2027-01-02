import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import type { Range } from "@/lib/adminRange";
import { Button } from "@/shared/ui/button";
import { Chart } from "./charts/Chart";
import { COLORS } from "./features";
import { tabLink } from "./tabs";
import { useAddress, useRange } from "./ui/address";
import { Ask } from "./ui/Ask";
import { Facts, Mail, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { DataTable, Pager, RowLink } from "./ui/DataTable";
import { Drawer } from "./ui/Drawer";
import { Choice, FilterBar, RangePicker, SearchBox, Segments } from "./ui/filters";
import { count, money, PLAN_OPTIONS, planName, plural, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Status } from "./ui/Status";
import { useSaved } from "./ui/useSaved";

const STATES = ["verified", "refunded", "failed", "pending"] as const;
const PAID = PLAN_OPTIONS.filter(plan => plan.value !== "free");

export default function Payments() {
  const { range } = useRange();
  return (
    <>
      <RangePicker />
      {"from" in range && <Money range={range} />}
    </>
  );
}

function Money({ range }: { range: Range }) {
  const { get, set, page } = useAddress();
  const [q, setQ] = useState("");
  const status = STATES.find(s => s === get("status"));
  const plan = (["starter", "pro", "proPlus", "sprint90"] as const).find(p => p === get("plan"));
  const sort = get("sort") === "amountPaise" ? "amountPaise" : "createdAt";
  const dir = get("dir") === "asc" ? "asc" : "desc";
  const query = trpc.admin.paymentList.useQuery(
    { from: range.from, to: range.to, q: q || undefined, status, plan, sort, dir, page },
    { placeholderData: previous => previous }
  );
  const data = query.data;
  const clear = () => set({ plan: null, status: null });
  const filtered = Boolean(q || status || plan);

  return (
    <Loaded query={query} loading="metrics">
      {data && (() => {
        const { summary } = data;
        const counts = { verified: summary.verified, refunded: summary.refunded, failed: summary.failed, pending: summary.pending };
        const all = summary.verified + summary.refunded + summary.failed + summary.pending;
        return (
          <>
            <MetricGrid>
              <Metric label="Taken" value={money(summary.grossPaise)} hint="Every confirmed payment, including ones refunded later." note={plural(summary.paid, "payment")} />
              <Metric label="Refunded" value={money(summary.refundedPaise)} note={plural(summary.refunded, "refund")} />
              <Metric label="Kept" value={money(summary.netPaise)} hint="Taken less refunded. Razorpay's own fees are not known here." />
              <Metric label="Average payment" value={summary.paid ? money(summary.averagePaise) : "—"} />
              <Metric label="Successful" value={count(summary.paid)} />
              <Metric label="Failed" value={count(summary.failed)} />
              <Metric label="Success rate" value={summary.successPercent === null ? "—" : `${summary.successPercent}%`} hint="Successful payments out of finished checkouts. Checkouts nobody finished are left out." />
              <Metric label="Not finished" value={count(summary.pending)} note="Opened a checkout and didn't pay" />
            </MetricGrid>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <Panel title="Kept each day" about="By the day the order was made. A refund lowers the day of its order.">
                <Chart label="Money kept each day" days={data.byDay.map(d => d.date)} format={money} empty="No confirmed payments in these dates."
                  series={[{ key: "net", label: "Kept", color: COLORS[0], values: data.byDay.map(d => d.netPaise) }]} />
              </Panel>
              <Panel flush title="By pass" about="Passes are paid once and don't renew.">
                {data.byPlan.length ? (
                  <DataTable
                    small
                    caption="Money by pass"
                    id={row => row.tier}
                    rows={data.byPlan}
                    columns={[
                      { head: "Pass", cell: row => planName(row.tier) },
                      { head: "Paid", number: true, cell: row => count(row.paid) },
                      { head: "Refunded", number: true, cell: row => count(row.refunded) },
                      { head: "Kept", number: true, cell: row => money(row.netPaise) },
                    ]}
                  />
                ) : <Empty title="No checkouts in these dates" />}
              </Panel>
            </div>
            <Segments
              label="Payment state"
              value={status ?? "all"}
              options={[{ value: "all", label: <>All <Count n={all} /></> }, ...STATES.map(s => ({ value: s, label: <>{{ verified: "Paid", refunded: "Refunded", failed: "Failed", pending: "Not paid" }[s]} <Count n={counts[s]} /></> }))]}
              onChange={value => set({ status: value === "all" ? null : value })}
            />
            <FilterBar
              search={<SearchBox label="Person or Razorpay ID" value={q} onSearch={text => { setQ(text); set({}); }} />}
              filters={<Choice label="Pass" any="Any pass" value={plan ?? ""} options={PAID} onChange={value => set({ plan: value })} />}
              applied={plan ? [{ label: planName(plan), clear: () => set({ plan: null }) }] : []}
              onClear={clear}
            />
            <Panel flush>
              {data.payments.length ? (
                <>
                  <DataTable
                    caption="Checkouts"
                    id={order => order.id}
                    rows={data.payments}
                    busy={query.isPlaceholderData}
                    sort={{ by: sort, dir, onChange: (by, next) => set({ sort: by, dir: next }) }}
                    columns={[
                      { head: "Customer", cell: order => <RowLink onClick={() => set({ open: order.id })} title={order.name || order.email || order.userId} sub={order.name && order.email ? <Mail>{order.email}</Mail> : undefined} /> },
                      { head: "Amount", sort: "amountPaise", number: true, cell: order => money(order.amountPaise) },
                      { head: "Pass", keep: true, cell: order => planName(order.tier) },
                      { head: "Status", keep: true, cell: order => <Status of={order.status} /> },
                      { head: "Transaction", wideOnly: true, cell: order => <code className="text-xs text-muted-foreground">{order.razorpayPaymentId ?? order.razorpayOrderId}</code> },
                      { head: "Date", sort: "createdAt", keep: true, cell: order => when(order.createdAt) },
                      { head: "Actions", hideHead: true, cell: order => order.status === "verified" && <Refund order={order} /> },
                    ]}
                  />
                  <Pager page={data.page} pages={data.pages} total={data.total} noun={data.total === 1 ? "checkout" : "checkouts"} onPage={next => set({ page: String(next) })} />
                </>
              ) : (
                <Empty title={filtered ? "No checkouts match" : "No checkouts in these dates"} action={filtered && <Button variant="outline" size="sm" onClick={() => { setQ(""); clear(); }}>Clear search and filters</Button>}>
                  {filtered ? "Try another name, email or Razorpay ID." : "Pick a longer period to see older ones."}
                </Empty>
              )}
            </Panel>
            <p className={muted}>{data.capped && "Only the newest 5,000 checkouts are counted. "}Card and bank details stay with Razorpay and never reach this page.</p>
            <OrderDrawer order={data.payments.find(order => order.id === get("open"))} onClose={() => set({ open: null })} />
          </>
        );
      })()}
    </Loaded>
  );
}

const Count = ({ n }: { n: number }) => <span className="text-xs tabular-nums text-muted-foreground">{count(n)}</span>;

type Order = { id: string; userId: string; name: string | null; email: string | null; tier: string; amountPaise: number; currency: string; days: number; credits: number; status: string; razorpayOrderId: string; razorpayPaymentId: string | null; createdAt: Date | string; updatedAt: Date | string };

function Refund({ order }: { order: Order }) {
  const saved = useSaved();
  const refund = trpc.admin.refundPayment.useMutation(saved(result => (result.duplicate ? "Already refunded." : "Refunded. That pass was removed.")));
  return (
    <Ask
      title={`Refund ${money(order.amountPaise)}?`}
      text={`The whole amount goes back to ${order.name || order.email || "the customer"} through Razorpay, and the pass it paid for is removed. This can't be undone.`}
      action={`Refund ${money(order.amountPaise)}`}
      destructive
      pending={refund.isPending}
      onConfirm={reason => refund.mutate({ paymentOrderId: order.id, reason })}
    >
      <Button variant="outline" size="sm" disabled={refund.isPending} aria-label={`Refund ${money(order.amountPaise)} to ${order.name || order.email || order.userId}`}>
        {refund.isPending ? "Refunding…" : "Refund"}
      </Button>
    </Ask>
  );
}

function OrderDrawer({ order, onClose }: { order?: Order; onClose: () => void }) {
  if (!order) return null;
  return (
    <Drawer open onClose={onClose} title={`${money(order.amountPaise)} · ${planName(order.tier)}`} about={order.name || order.email || order.userId} actions={order.status === "verified" && <Refund order={order} />}>
      <Facts
        rows={[
          ["Status", <Status of={order.status} />],
          ["Customer", <Link href={tabLink("users", { user: order.userId })} className="font-medium text-primary underline-offset-4 hover:underline">{order.name || order.email || order.userId}</Link>],
          ["Email", order.email ?? "—"],
          ["Amount", `${money(order.amountPaise)} ${order.currency}`],
          ["Pass", `${planName(order.tier)}, ${plural(order.days, "day")}, ${plural(order.credits, "credit")}`],
          ["Payment ID", order.razorpayPaymentId ? <code className="text-xs">{order.razorpayPaymentId}</code> : "None. It wasn't paid."],
          ["Order ID", <code className="text-xs">{order.razorpayOrderId}</code>],
          ["Checkout opened", when(order.createdAt)],
          ["Last change", when(order.updatedAt)],
        ]}
      />
    </Drawer>
  );
}
