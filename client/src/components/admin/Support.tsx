import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { pageOf } from "@shared/adminMetrics";
import { tabLink } from "./tabs";
import { useAddress } from "./ui/address";
import { Facts, Mail, muted, Panel } from "./ui/cards";
import { DataTable, Pager, RowLink } from "./ui/DataTable";
import { Drawer } from "./ui/Drawer";
import { Choice, FilterBar, SearchBox, Segments } from "./ui/filters";
import { count, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Status } from "./ui/Status";
import { useSaved } from "./ui/useSaved";

const STATES = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
] as const;
type State = (typeof STATES)[number]["value"];

export default function Support() {
  const { get, set, page } = useAddress();
  const [q, setQ] = useState("");
  const saved = useSaved();
  const query = trpc.admin.tickets.useQuery();
  const save = trpc.admin.setTicketStatus.useMutation(saved("Request updated."));
  const tickets = query.data ?? [];
  const state = STATES.find(s => s.value === get("status"))?.value;
  const words = q.toLowerCase();
  const shown = pageOf(
    tickets.filter(t => (!state || t.status === state) && `${t.title} ${t.description} ${t.name ?? ""} ${t.email ?? ""}`.toLowerCase().includes(words)),
    page,
    25
  );
  const open = tickets.find(t => t.id === get("open"));
  return (
    <Loaded query={query}>
      <Segments
        label="Request state"
        value={state ?? "all"}
        options={[{ value: "all" as const, label: `All ${count(tickets.length)}` }, ...STATES.map(s => ({ value: s.value, label: `${s.label} ${count(tickets.filter(t => t.status === s.value).length)}` }))]}
        onChange={value => set({ status: value === "all" ? null : value })}
      />
      <FilterBar search={<SearchBox label="Words, name or email" value={q} onSearch={text => { setQ(text); set({}); }} />} applied={[]} onClear={() => setQ("")} />
      <Panel flush>
        {shown.rows.length ? (
          <>
            <DataTable
              caption="Support requests"
              id={t => t.id}
              rows={shown.rows}
              columns={[
                { head: "Request", cell: t => <RowLink onClick={() => set({ open: t.id })} title={t.title} sub={<span className="line-clamp-1">{t.description}</span>} /> },
                { head: "From", cell: t => <span className="@4xl:block @4xl:min-w-40">{t.name || <Mail>{t.email || t.userId}</Mail>}</span> },
                { head: "Priority", keep: true, cell: t => <span className="capitalize">{t.priority}</span> },
                { head: "Status", keep: true, cell: t => <Status of={t.status} /> },
                { head: "Sent", keep: true, cell: t => when(t.createdAt) },
              ]}
            />
            <Pager page={shown.page} pages={shown.pages} total={shown.total} noun={shown.total === 1 ? "request" : "requests"} onPage={next => set({ page: String(next) })} />
          </>
        ) : (
          <Empty title={tickets.length ? "No requests match" : "No support requests"}>{tickets.length ? "Try another word or state." : "They appear here when someone sends one."}</Empty>
        )}
      </Panel>
      {open && (
        <Drawer open onClose={() => set({ open: null })} title={open.title} about={`Sent ${when(open.createdAt)}`}>
          <p className="whitespace-pre-wrap text-sm leading-6 text-foreground [overflow-wrap:anywhere]">{open.description}</p>
          <div className="mt-5 max-w-60">
            <Choice label="Status" showLabel value={open.status} options={STATES} disabled={save.isPending} onChange={value => save.mutate({ id: open.id, status: value as State })} />
          </div>
          <div className="mt-4">
            <Facts
              rows={[
                ["From", <Link href={tabLink("users", { user: open.userId })} className="font-medium text-primary underline-offset-4 hover:underline">{open.name || open.email || open.userId}</Link>],
                ["Email", open.email ? <a href={`mailto:${open.email}`} className="font-medium text-primary underline-offset-4 hover:underline">{open.email}</a> : "—"],
                ["Priority", <span className="capitalize">{open.priority}</span>],
              ]}
            />
          </div>
          <p className={`mt-3 ${muted}`}>Replies are sent from your own email. HexaCV doesn't keep them.</p>
        </Drawer>
      )}
    </Loaded>
  );
}
