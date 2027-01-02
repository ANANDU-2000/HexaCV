import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { dayRange, istDay } from "@shared/adminMetrics";
import { actionName } from "./features";
import { useAddress } from "./ui/address";
import { Facts, Mail, muted, Panel } from "./ui/cards";
import { DataTable, Pager, RowLink } from "./ui/DataTable";
import { Drawer } from "./ui/Drawer";
import { Choice, DateBox, FilterBar, SearchBox, Segments, type Applied } from "./ui/filters";
import { onDay, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";

const VIEWS = [
  { value: "all", label: "Everything" },
  { value: "refund", label: "Refunds" },
  { value: "role", label: "Role changes" },
  { value: "suspend", label: "Suspensions" },
  { value: "config", label: "Settings" },
] as const;
const MORE = [
  { value: "pass", label: "Passes" },
  { value: "ai", label: "AI" },
  { value: "jobs", label: "Jobs" },
  { value: "support", label: "Support" },
  { value: "account", label: "Account deletions" },
] as const;
const GROUPS = [...VIEWS.slice(1), ...MORE] as { value: Exclude<(typeof VIEWS)[number]["value"], "all"> | (typeof MORE)[number]["value"]; label: string }[];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default function Audit() {
  const { get, set, page } = useAddress();
  const [q, setQ] = useState("");
  const group = GROUPS.find(g => g.value === get("group"));
  const from = DAY.test(get("from") ?? "") ? get("from")! : "";
  const to = DAY.test(get("to") ?? "") ? get("to")! : "";
  const query = trpc.admin.auditList.useQuery(
    { q: q || undefined, group: group?.value, from: from ? dayRange(from, from).from : undefined, to: to ? dayRange(to, to).to : undefined, page },
    { placeholderData: previous => previous }
  );
  const data = query.data;
  const open = data?.entries.find(entry => String(entry.id) === get("open"));
  const today = istDay(new Date());
  const applied: Applied[] = [
    group && MORE.some(m => m.value === group.value) && { label: group.label, clear: () => set({ group: null }) },
    from && { label: `From ${onDay(from)}`, clear: () => set({ from: null }) },
    to && { label: `To ${onDay(to)}`, clear: () => set({ to: null }) },
  ].filter(item => !!item);
  const clear = () => set({ group: null, from: null, to: null });
  return (
    <>
      <Segments label="What changed" value={VIEWS.find(v => v.value === group?.value)?.value ?? (group ? ("" as "all") : "all")} options={VIEWS} onChange={value => set({ group: value === "all" ? null : value })} />
      <FilterBar
        search={<SearchBox label="Person, action or reason" value={q} onSearch={text => { setQ(text); set({}); }} />}
        applied={applied}
        onClear={clear}
        filters={
          <>
            <Choice label="More actions" any="More actions" value={MORE.find(m => m.value === group?.value)?.value ?? ""} options={MORE} onChange={value => set({ group: value })} />
            <div className="flex flex-wrap items-center gap-2 max-md:grid max-md:gap-3">
              <DateBox label="From" value={from} max={to || today} onChange={value => set({ from: value })} />
              <DateBox label="to" value={to} min={from} max={today} onChange={value => set({ to: value })} />
            </div>
          </>
        }
      />
      <Panel flush>
        <Loaded query={query}>
          {data && (data.entries.length ? (
            <>
              <DataTable
                caption="Admin and account actions"
                id={entry => String(entry.id)}
                rows={data.entries}
                busy={query.isPlaceholderData}
                columns={[
                  { head: "Action", cell: entry => <RowLink onClick={() => set({ open: String(entry.id) })} title={actionName(entry.action)} sub={<code className="text-xs">{entry.action}</code>} /> },
                  { head: "By", cell: entry => <Mail>{entry.actor}</Mail> },
                  { head: "On", cell: entry => <Mail>{entry.target}</Mail> },
                  { head: "Reason", cell: entry => <span className="line-clamp-2">{entry.reason || "—"}</span> },
                  { head: "When", keep: true, cell: entry => when(entry.createdAt) },
                ]}
              />
              <Pager page={data.page} pages={data.pages} total={data.total} noun={data.total === 1 ? "entry" : "entries"} onPage={next => set({ page: String(next) })} />
            </>
          ) : (
            <Empty title={q || group || applied.length ? "Nothing matches" : "Nothing has been logged yet"} action={(q || group || applied.length > 0) && <Button variant="outline" size="sm" onClick={() => { setQ(""); clear(); }}>Clear search and filters</Button>}>
              Refunds, role changes, suspensions and settings are logged as they happen.
            </Empty>
          ))}
        </Loaded>
      </Panel>
      <p className={muted}>{data?.capped && "Only the newest 2,000 entries are searched. "}Secret values are never written here, only which key changed.</p>
      {open && (
        <Drawer open onClose={() => set({ open: null })} title={actionName(open.action)} about={when(open.createdAt)}>
          <Facts
            rows={[
              ["Reason", open.reason || "None given"],
              ["Code", <code className="text-xs">{open.action}</code>],
              ["By", open.actor],
              ["By ID", <code className="text-xs">{open.actorId}</code>],
              ["On", open.target],
              ["On ID", <code className="text-xs">{open.targetId}</code>],
              ["Entry", String(open.id)],
            ]}
          />
        </Drawer>
      )}
    </>
  );
}
