import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { tabLink } from "./tabs";
import { loneLink, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { count, when } from "./ui/format";
import { Loaded } from "./ui/states";
import { Status } from "./ui/Status";

/** Every check has one place. One the server adds later lands in "Other". */
const GROUPS: [string, string[]][] = [
  ["Database and security", ["Database", "Config encryption", "Admins"]],
  ["AI", ["AI provider", "AI switch", "AI spend today", "AI credit"]],
  ["Payments", ["Payments", "Payment webhook"]],
  ["Jobs", ["Job search API", "Job search requests", "Job refresh", "Job sources"]],
  ["Email and applying", ["Gmail OAuth", "Outlook OAuth", "Cloud apply"]],
];

export default function Health() {
  const health = trpc.admin.health.useQuery();
  const db = trpc.admin.dbStatus.useQuery();
  const keys = trpc.admin.keys.useQuery();
  const test = trpc.admin.testKey.useMutation({
    onSuccess: result => void (result.success ? toast.success(result.message) : toast.error(result.message)),
    onError: error => toast.error(error.message),
  });
  const checks = health.data ?? [];
  const named = new Set(GROUPS.flatMap(([, names]) => names));
  const groups = [
    ...GROUPS.map(([title, names]) => ({ title, checks: checks.filter(c => names.includes(c.name)) })),
    { title: "Other", checks: checks.filter(c => !named.has(c.name)) },
  ].filter(group => group.checks.length);
  const inState = (state: string) => checks.filter(c => c.state === state).length;
  const busy = health.isFetching || db.isFetching;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={muted} aria-live="polite">{health.dataUpdatedAt ? `Last checked ${when(new Date(health.dataUpdatedAt))}. ` : ""}These are checks made now. Past outages are not recorded.</p>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => { void health.refetch(); void db.refetch(); void keys.refetch(); }}>
          <RefreshCw className={busy ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden /> {busy ? "Checking…" : "Check again"}
        </Button>
      </div>
      <Loaded query={health} loading="metrics">
        <MetricGrid>
          <Metric label="Working" value={count(inState("ok"))} note={`Of ${count(checks.length)} checks`} />
          <Metric label="To check" value={count(inState("warn"))} />
          <Metric label="Not working" value={count(inState("fail"))} />
          <Metric label="Database" value={db.data ? (db.data.latencyMs === null ? "Offline" : `${count(db.data.latencyMs)} ms`) : "—"} note={db.data ? `${db.data.label} · ${db.data.projectId ?? "default"}` : db.error ? "Couldn't be read" : undefined} hint="How long one read took just now." />
        </MetricGrid>
        <div className="grid items-start gap-4 lg:grid-cols-2 min-[1800px]:grid-cols-3">
          {groups.map(group => (
            <Panel key={group.title} flush title={group.title}>
              <ul className="divide-y divide-border-subtle border-t border-border-subtle">
                {group.checks.map(check => (
                  <li key={check.name} className="flex items-start justify-between gap-4 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{check.name}</p>
                      <Detail text={check.detail} />
                    </div>
                    <Status of={check.state} />
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>
      </Loaded>
      <Panel flush title="Key tests" about="Asks each provider whether its saved key works." action={<Link href={tabLink("config")} className={loneLink}>Change keys</Link>}>
        <Loaded query={keys}>
          <ul className="grid border-t border-border-subtle md:grid-cols-2 min-[1800px]:grid-cols-3">
            {keys.data?.map(key => (
              <li key={key.keyName} className="flex min-h-14 items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 sm:px-5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{key.label}</p>
                  <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{key.isConfigured ? "Saved" : "Not set"} · {key.keyName}</p>
                </div>
                {key.isConfigured && (
                  <Button variant="outline" size="sm" disabled={test.isPending} aria-label={`Test ${key.label}`} onClick={() => test.mutate({ keyName: key.keyName })}>
                    {test.isPending && test.variables?.keyName === key.keyName ? "Testing…" : "Test"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Loaded>
      </Panel>
    </>
  );
}

/** Some checks name hundreds of sources. Those fold away. */
function Detail({ text }: { text: string }) {
  if (text.length <= 220) return <p className={`${muted} [overflow-wrap:anywhere]`}>{text}</p>;
  return (
    <details className={muted}>
      <summary className="cursor-pointer pointer-coarse:min-h-11 rounded-md outline-none [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-ring">{text.slice(0, 140).trimEnd()}… <span className="font-medium text-primary">Show all</span></summary>
      <p className="mt-2 [overflow-wrap:anywhere]">{text}</p>
    </details>
  );
}
