import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { dayRange, istDay } from "@shared/adminMetrics";
import { actionName } from "./features";
import { tabLink } from "./tabs";
import { useAddress } from "./ui/address";
import { Ask } from "./ui/Ask";
import { Facts, loneLink, Mail, muted, Panel, touchMenu } from "./ui/cards";
import { DataTable, Pager, RowLink } from "./ui/DataTable";
import { Drawer } from "./ui/Drawer";
import { Choice, DateBox, FilterBar, SearchBox, type Applied } from "./ui/filters";
import { count, money, onDay, PLAN_OPTIONS, planName, plural, usd, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Status } from "./ui/Status";
import { useSaved } from "./ui/useSaved";

const STATUSES = [{ value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }] as const;
const ROLES = [{ value: "user", label: "User" }, { value: "admin", label: "Admin" }] as const;
const SORTS = ["createdAt", "lastSignedIn", "name"] as const;
const pick = <T extends string>(value: string | null, from: readonly T[]) => from.find(item => item === value);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

type Person = { id: string; name: string | null; email: string | null; role: string; suspended: boolean; plan: string };
type Change = "suspend" | "reactivate" | "addPass" | "endPass" | "makeAdmin" | "removeAdmin";

const CHANGES: Record<Change, { label: string; title: (who: string) => string; text: string; destructive?: boolean }> = {
  suspend: { label: "Suspend", title: who => `Suspend ${who}?`, text: "They can't use HexaCV until you reactivate the account. Nothing is deleted.", destructive: true },
  reactivate: { label: "Reactivate", title: who => `Reactivate ${who}?`, text: "They can use HexaCV again straight away." },
  addPass: { label: "Add a Pro pass", title: who => `Give ${who} a Pro pass?`, text: "It starts now and costs them nothing. No payment is recorded." },
  endPass: { label: "End the pass", title: who => `End ${who}'s pass?`, text: "They go back to the free plan now. This does not refund a payment; use Revenue for that.", destructive: true },
  makeAdmin: { label: "Make admin", title: who => `Make ${who} an admin?`, text: "Admins can see every account, refund payments and change keys. It applies at their next sign-in.", destructive: true },
  removeAdmin: { label: "Remove admin", title: who => `Remove ${who} as an admin?`, text: "They lose access to this area. The last admin can't be removed.", destructive: true },
};

/** What may be offered. The server refuses the rest as well. */
function changesFor(user: Person, me?: string): Change[] {
  const changes: Change[] = ["addPass"];
  if (user.plan !== "free") changes.push("endPass");
  if (user.id !== me && user.role !== "admin") changes.push(user.suspended ? "reactivate" : "suspend");
  changes.push(user.role === "admin" ? "removeAdmin" : "makeAdmin");
  return changes;
}

const nameOf = (user: { id: string; name?: string | null; email?: string | null }) => user.name || user.email || user.id;

export default function Users() {
  const { user: me } = useAuth();
  const { get, set, page } = useAddress();
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState<{ change: Change; user: Person } | null>(null);
  const saved = useSaved();
  const suspend = trpc.admin.setSuspended.useMutation(saved("Account updated."));
  const role = trpc.admin.setUserRole.useMutation(saved("Role updated. It applies at their next sign-in."));
  const pass = trpc.admin.grantPass.useMutation(saved("Pass updated."));

  const status = pick(get("status"), ["active", "suspended"] as const);
  const roleIs = pick(get("role"), ["user", "admin"] as const);
  const plan = pick(get("plan"), ["free", "starter", "pro", "proPlus", "sprint90"] as const);
  const from = DAY.test(get("from") ?? "") ? get("from")! : "";
  const to = DAY.test(get("to") ?? "") ? get("to")! : "";
  const sort = pick(get("sort"), SORTS) ?? "createdAt";
  const dir = get("dir") === "asc" ? "asc" : "desc";

  const query = trpc.admin.userList.useQuery(
    { q: q || undefined, status, role: roleIs, plan, from: from ? dayRange(from, from).from : undefined, to: to ? dayRange(to, to).to : undefined, sort, dir, page },
    { placeholderData: previous => previous }
  );
  const data = query.data;

  const applied: Applied[] = [
    status && { label: status === "active" ? "Active" : "Suspended", clear: () => set({ status: null }) },
    roleIs && { label: roleIs === "admin" ? "Admins" : "Users", clear: () => set({ role: null }) },
    plan && { label: planName(plan), clear: () => set({ plan: null }) },
    from && { label: `Registered from ${onDay(from)}`, clear: () => set({ from: null }) },
    to && { label: `Registered to ${onDay(to)}`, clear: () => set({ to: null }) },
  ].filter(item => !!item);
  const clear = () => set({ status: null, role: null, plan: null, from: null, to: null });

  const confirm = (reason: string) => {
    if (!asking) return;
    const userId = asking.user.id;
    switch (asking.change) {
      case "suspend":
      case "reactivate":
        return suspend.mutate({ userId, suspended: asking.change === "suspend", reason });
      case "addPass":
        return pass.mutate({ userId, tier: "pro", reason });
      case "endPass":
        return pass.mutate({ userId, tier: "free", reason });
      case "makeAdmin":
      case "removeAdmin":
        return role.mutate({ userId, role: asking.change === "makeAdmin" ? "admin" : "user", reason });
    }
  };
  const ask = (change: Change, user: Person) => setAsking({ change, user });
  const open = get("user");

  return (
    <>
      <FilterBar
        search={<SearchBox label="Name or email" value={q} onSearch={text => { setQ(text); set({}); }} />}
        applied={applied}
        onClear={clear}
        filters={
          <>
            <Choice label="Status" any="Any status" value={status ?? ""} options={STATUSES} onChange={value => set({ status: value })} />
            <Choice label="Role" any="Any role" value={roleIs ?? ""} options={ROLES} onChange={value => set({ role: value })} />
            <Choice label="Plan" any="Any plan" value={plan ?? ""} options={PLAN_OPTIONS} onChange={value => set({ plan: value })} />
            <div className="flex flex-wrap items-center gap-2 max-md:grid max-md:gap-3">
              <DateBox label="Registered from" value={from} max={to || istDay(new Date())} onChange={value => set({ from: value })} />
              <DateBox label="to" value={to} min={from} max={istDay(new Date())} onChange={value => set({ to: value })} />
            </div>
          </>
        }
      />
      <Panel flush>
        <Loaded query={query}>
          {data && (data.users.length ? (
            <>
              <DataTable
                caption="Accounts"
                id={user => user.id}
                rows={data.users}
                busy={query.isPlaceholderData}
                sort={{ by: sort, dir, onChange: (by, next) => set({ sort: by, dir: next }) }}
                columns={[
                  {
                    head: "User",
                    sort: "name",
                    cell: user => (
                      <RowLink
                        onClick={() => set({ user: user.id })}
                        lead={<Avatar className="size-8 shrink-0"><AvatarFallback className="bg-muted text-xs font-semibold">{nameOf(user).charAt(0).toUpperCase()}</AvatarFallback></Avatar>}
                        title={user.name || "No name"}
                        sub={<Mail>{user.email ?? user.id}</Mail>}
                      />
                    ),
                  },
                  { head: "Role", wideOnly: true, cell: user => (user.role === "admin" ? <Badge variant="info">Admin</Badge> : "User") },
                  { head: "Plan", cell: user => <>{planName(user.plan)}{user.plan !== "free" && user.planUntil && <span className="block text-xs text-muted-foreground">until {onDay(user.planUntil)}</span>}</> },
                  { head: "CVs", wideOnly: true, number: true, cell: user => count(user.resumes) },
                  { head: "Applications", wideOnly: true, number: true, cell: user => count(user.applications) },
                  { head: "Status", keep: true, cell: user => <Status of={user.suspended ? "suspended" : "active"} /> },
                  { head: "Registered", sort: "createdAt", cell: user => <span className="@2xl:whitespace-nowrap">{onDay(user.createdAt)}</span> },
                  { head: "Last sign-in", wideOnly: true, sort: "lastSignedIn", cell: user => <span className="@2xl:whitespace-nowrap">{onDay(user.lastSignedIn)}</span> },
                  {
                    head: "Actions",
                    hideHead: true,
                    corner: true,
                    cell: user => (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${nameOf(user)}`}><Ellipsis aria-hidden /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className={touchMenu}>
                          <DropdownMenuItem onClick={() => set({ user: user.id })}>View details</DropdownMenuItem>
                          {changesFor(user, me?.id).map(change => (
                            <DropdownMenuItem key={change} className={CHANGES[change].destructive ? "text-destructive focus:text-destructive" : ""} onClick={() => ask(change, user)}>
                              {CHANGES[change].label}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ),
                  },
                ]}
              />
              <Pager page={data.page} pages={data.pages} total={data.total} noun={data.total === 1 ? "account" : "accounts"} onPage={next => set({ page: String(next) })} />
            </>
          ) : (
            <Empty title="No accounts match" action={(applied.length > 0 || q) && <Button variant="outline" size="sm" onClick={() => { setQ(""); clear(); }}>Clear search and filters</Button>}>
              Try part of a name or email, or remove a filter.
            </Empty>
          ))}
        </Loaded>
      </Panel>
      <p className={muted}>
        {data?.capped && "Only the newest 5,000 accounts are searched. "}What people write in their CVs is never shown here.
      </p>
      {open && <UserDrawer key={open} id={open} me={me?.id} onClose={() => set({ user: null })} onAsk={ask} />}
      {asking && (
        <Ask
          open
          onOpenChange={next => !next && setAsking(null)}
          title={CHANGES[asking.change].title(nameOf(asking.user))}
          text={CHANGES[asking.change].text}
          action={CHANGES[asking.change].label}
          destructive={CHANGES[asking.change].destructive}
          pending={suspend.isPending || role.isPending || pass.isPending}
          onConfirm={confirm}
        />
      )}
    </>
  );
}

function UserDrawer({ id, me, onClose, onAsk }: { id: string; me?: string; onClose: () => void; onAsk: (change: Change, user: Person) => void }) {
  const query = trpc.admin.userActivity.useQuery({ userId: id });
  const data = query.data;
  const profile = data?.profile;
  const person: Person | null = data && profile ? { ...profile, name: profile.name ?? null, email: profile.email ?? null, plan: data.usage.plan } : null;
  return (
    <Drawer
      open
      onClose={onClose}
      title={person ? nameOf(person) : "Account"}
      about={person?.name ? person.email : undefined}
      actions={person && changesFor(person, me).map(change => (
        <Button key={change} size="sm" variant="outline" className={CHANGES[change].destructive ? "text-destructive" : ""} onClick={() => onAsk(change, person)}>
          {CHANGES[change].label}
        </Button>
      ))}
    >
      <Loaded query={query}>
        {data && person && profile && (
          <Tabs defaultValue="account" className="gap-4">
            <TabsList aria-label="Account details" className="pointer-coarse:h-12">
              <TabsTrigger value="account">Account</TabsTrigger>
              <TabsTrigger value="payments">Payments</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
              <TabsTrigger value="tickets">Support</TabsTrigger>
              <TabsTrigger value="audit">Audit</TabsTrigger>
            </TabsList>
            <TabsContent value="account">
              <Facts
                rows={[
                  ["Status", <Status of={profile.suspended ? "suspended" : "active"} />],
                  ["Role", profile.role === "admin" ? "Admin" : "User"],
                  ["Email", profile.email ?? "—"],
                  ["Signs in with", profile.loginMethod ?? "—"],
                  ["Registered", when(profile.createdAt)],
                  ["Last sign-in", when(profile.lastSignedIn)],
                  ["Account ID", <code className="text-xs">{profile.id}</code>],
                ]}
              />
            </TabsContent>
            <TabsContent value="payments" className="space-y-4">
              <Facts
                rows={[
                  ["Plan", planName(data.usage.plan)],
                  ["Runs until", when(data.usage.until)],
                  ["Credits left", count(data.usage.remaining)],
                ]}
              />
              <Lines
                label="Payments"
                empty="No checkouts."
                rows={data.payments.map(p => ({ id: p.id, title: money(p.amountPaise), sub: when(p.createdAt), side: <Status of={p.status} /> }))}
              />
            </TabsContent>
            <TabsContent value="activity">
              <Facts
                rows={[
                  ["CVs", count(data.resumes)],
                  ["Saved jobs", count(data.savedJobs)],
                  ["Applications", Object.entries(data.applicationsByStatus).map(([state, n]) => `${count(n)} ${state}`).join(", ") || "None"],
                  ["AI calls", plural(data.ai.calls, "call")],
                  ["AI spend", `${usd(data.ai.spendUsd)} in the last 30 days (estimate)`],
                ]}
              />
            </TabsContent>
            <TabsContent value="tickets">
              <Lines label="Support requests" empty="No support requests." rows={data.tickets.map(t => ({ id: t.id, title: t.title, sub: when(t.createdAt), side: <Status of={t.status} /> }))} />
              {data.tickets.length > 0 && <a href={tabLink("support")} className={`mt-3 ${loneLink}`}>Open Support</a>}
            </TabsContent>
            <TabsContent value="audit">
              <Lines label="Admin actions" empty="No admin has changed this account." rows={data.audit.map(entry => ({ id: String(entry.id), title: actionName(entry.action), sub: entry.reason, side: <span className="text-xs text-muted-foreground">{when(entry.createdAt)}</span> }))} />
            </TabsContent>
          </Tabs>
        )}
        {data && !person && <Empty title="This account no longer exists" />}
      </Loaded>
    </Drawer>
  );
}

function Lines({ label, rows, empty }: { label: string; rows: { id: string; title: string; sub?: string | null; side: React.ReactNode }[]; empty: string }) {
  if (!rows.length) return <p className={`py-6 text-center ${muted}`}>{empty}</p>;
  return (
    <ul aria-label={label} className="divide-y divide-border-subtle">
      {rows.map(row => (
        <li key={row.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block font-medium text-foreground">{row.title}</span>
            {row.sub && <span className="block text-[13px] text-muted-foreground">{row.sub}</span>}
          </span>
          <span className="shrink-0">{row.side}</span>
        </li>
      ))}
    </ul>
  );
}
