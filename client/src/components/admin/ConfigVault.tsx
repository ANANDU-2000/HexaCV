import { ExternalLink, Lock, RefreshCw, RotateCcw, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import { useAddress } from "./ui/address";
import { Ask } from "./ui/Ask";
import { Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { FilterBar, SearchBox, Segments } from "./ui/filters";
import { count, when } from "./ui/format";
import { Empty, Loaded } from "./ui/states";

const CATEGORIES = ["AI & LLM", "Payments", "Email & OAuth", "Jobs & Cron", "Analytics & SEO"] as const;
type Category = (typeof CATEGORIES)[number];

type Entry = {
  keyName: string;
  label: string;
  category: Category;
  description: string;
  isSecret: boolean;
  inputType: "secret" | "text" | "number" | "boolean" | "url";
  providerUrl?: string;
  placeholder?: string;
  isConfigured: boolean;
  source: "db" | "env" | "default" | "none";
  maskedHint: string | null;
  value: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

const SOURCE = {
  db: { label: "Saved here", variant: "success" },
  env: { label: "From the server", variant: "info" },
  default: { label: "Default", variant: "neutral" },
  none: { label: "Not set", variant: "warning" },
} as const;

const TESTABLE = new Set([
  "OPENROUTER_API_KEY",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAPIDAPI_KEY",
  "ADZUNA_APP_KEY",
  "JOOBLE_API_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REDIRECT_URI",
  "OUTLOOK_CLIENT_ID",
  "OUTLOOK_CLIENT_SECRET",
  "OUTLOOK_REDIRECT_URI",
]);

export default function ConfigVault() {
  const { get, set } = useAddress();
  const [q, setQ] = useState("");
  const query = trpc.admin.configList.useQuery();
  const category = CATEGORIES.find(c => c === get("category"));
  const data = query.data;
  const words = q.toLowerCase().trim();
  const entries = ((data?.entries ?? []) as Entry[]).filter(e => (!category || e.category === category) && `${e.label} ${e.keyName} ${e.description}`.toLowerCase().includes(words));
  return (
    <Loaded query={query} loading="metrics">
      {data && (
        <>
          <MetricGrid>
            <Metric label="Set" value={count(data.entries.filter(e => e.isConfigured).length)} note={`Of ${count(data.entries.length)} settings`} />
            <Metric label="Changed here" value={count(data.entries.filter(e => e.source === "db").length)} note="The rest come from the server or a default" />
            <Metric label="Secret storage" value={data.encryption.ready ? "Encrypted" : "Not ready"} note={data.encryption.ready ? "AES-256-GCM. Secrets can be replaced, never read." : "Set TOKEN_ENCRYPTION_KEY on the server to save secrets."} />
            <Metric label="Database" value={data.db.latencyMs === null ? "Offline" : `${count(data.db.latencyMs)} ms`} note={`${data.db.label} · ${data.db.projectId ?? "default"}`} />
          </MetricGrid>
          <Segments label="Kind of setting" value={category ?? "all"} options={[{ value: "all" as const, label: "All" }, ...CATEGORIES.map(c => ({ value: c, label: c }))]} onChange={value => set({ category: value === "all" ? null : value })} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FilterBar search={<SearchBox label="Setting name" value={q} onSearch={setQ} className="basis-64" />} applied={[]} onClear={() => setQ("")} />
            <Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}>
              <RefreshCw className={query.isFetching ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden /> Refresh
            </Button>
          </div>
          {entries.length === 0 && <Panel><Empty title="No settings match">Try another name or kind.</Empty></Panel>}
          {CATEGORIES.map(name => {
            const here = entries.filter(e => e.category === name);
            const parts = [
              { title: "Keys and secrets", rows: here.filter(e => e.isSecret) },
              { title: "Values and switches", rows: here.filter(e => !e.isSecret) },
            ].filter(part => part.rows.length);
            return here.length > 0 && (
              <Panel key={name} flush title={name}>
                {parts.map(part => (
                  <div key={part.title}>
                    <h3 className="border-y border-border-subtle bg-muted/60 px-4 py-2 text-xs font-medium text-muted-foreground sm:px-5">{part.title}</h3>
                    <ul className="divide-y divide-border-subtle">
                      {part.rows.map(entry => <Row key={entry.keyName} entry={entry} ready={data.encryption.ready} />)}
                    </ul>
                  </div>
                ))}
              </Panel>
            );
          })}
          <p className={`max-w-[80ch] ${muted}`}>
            Changes work straight away, without a new release, and are written to the audit log with your name but never the secret. FIREBASE_PROJECT_ID, the service account and TOKEN_ENCRYPTION_KEY stay on the server, because it needs them to read everything else.
          </p>
        </>
      )}
    </Loaded>
  );
}

function Row({ entry, ready }: { entry: Entry; ready: boolean }) {
  const utils = trpc.useUtils();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  const done = (message: string) => ({
    onSuccess: () => {
      toast.success(message);
      setEditing(false);
      setDraft("");
      void utils.admin.invalidate();
    },
    onError: (error: { message: string }) => void toast.error(error.message),
  });
  const save = trpc.admin.setConfigValue.useMutation(done(`${entry.label} saved. It's in use now.`));
  const clear = trpc.admin.clearConfigValue.useMutation(done(`${entry.label} is back to the server's value.`));
  const test = trpc.admin.testKey.useMutation({
    onSuccess: result => void (result.success ? toast.success(result.message) : toast.error(result.message)),
    onError: error => toast.error(error.message),
  });
  const isSwitch = entry.inputType === "boolean";
  const on = entry.value === "true";
  const badge = SOURCE[entry.source];
  const locked = entry.isSecret && !ready;
  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <div className="flex flex-wrap items-center gap-2">
            {entry.isSecret && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
            <h4 className="text-sm font-semibold text-foreground">{entry.label}</h4>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
          <p className={`mt-1 max-w-[72ch] ${muted}`}>{entry.description}</p>
          {!isSwitch && (entry.isSecret ? entry.maskedHint : true) && (
            <p className="mt-1.5 text-[13px] text-foreground [overflow-wrap:anywhere]">
              {entry.isSecret ? <code className="text-xs">{entry.maskedHint}</code> : entry.value || <span className="text-muted-foreground">Empty</span>}
            </p>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <code className="text-xs [overflow-wrap:anywhere]">{entry.keyName}</code>
            {entry.updatedAt && <span>Changed {when(entry.updatedAt)}{entry.updatedBy ? ` by ${entry.updatedBy}` : ""}</span>}
            {entry.providerUrl && (
              <a href={entry.providerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline pointer-coarse:min-h-11">
                Provider's console <ExternalLink className="size-3" aria-hidden />
              </a>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isSwitch && <span className={muted}>{on ? "On" : "Off"}</span>}
          {isSwitch && <Switch aria-label={entry.label} checked={on} disabled={save.isPending} onCheckedChange={() => setAsking(true)} />}
          {!isSwitch && TESTABLE.has(entry.keyName) && entry.isConfigured && (
            <Button variant="outline" size="sm" disabled={test.isPending} aria-label={`Test ${entry.label}`} onClick={() => test.mutate({ keyName: entry.keyName })}>
              <Zap aria-hidden /> {test.isPending ? "Testing…" : "Test"}
            </Button>
          )}
          {entry.source === "db" && (
            <Ask
              reason="none"
              destructive
              title={`Reset ${entry.label}?`}
              text={entry.isSecret ? "The value saved here is deleted and can't be read back. HexaCV uses the server's own value, or nothing if there isn't one." : "The value saved here is deleted. HexaCV uses the server's value or the default."}
              action="Reset"
              pending={clear.isPending}
              onConfirm={() => clear.mutate({ keyName: entry.keyName })}
            >
              <Button variant="ghost" size="sm" disabled={clear.isPending} aria-label={`Reset ${entry.label}`}><RotateCcw aria-hidden /> Reset</Button>
            </Ask>
          )}
          {!isSwitch && (
            <Button
              variant="outline"
              size="sm"
              aria-expanded={editing}
              aria-label={`${editing ? "Close" : entry.isSecret ? (entry.isConfigured ? "Replace" : "Add") : "Edit"} ${entry.label}`}
              onClick={() => { setEditing(!editing); setDraft(entry.isSecret ? "" : (entry.value ?? "")); }}
            >
              {editing ? "Close" : entry.isSecret ? (entry.isConfigured ? "Replace" : "Add key") : "Edit"}
            </Button>
          )}
        </div>
      </div>
      {editing && !isSwitch && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2 rounded-[14px] bg-muted p-3"
          onSubmit={e => {
            e.preventDefault();
            save.mutate({ keyName: entry.keyName, value: draft });
          }}
        >
          <label className="min-w-0 flex-1 basis-64 text-[13px] font-medium text-foreground">
            {entry.isSecret ? "New value. It can't be read back after saving." : "Value"}
            {entry.keyName === "GOOGLE_REPORTING_SA_JSON" ? (
              <Textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder={entry.placeholder ?? '{"type":"service_account",...}'} autoFocus required rows={5} autoComplete="off" spellCheck={false} disabled={locked} className="mt-1.5 bg-card font-mono text-xs" />
            ) : (
              <Input
                type={entry.isSecret ? "password" : entry.inputType === "number" ? "number" : "text"}
                step={entry.inputType === "number" ? "any" : undefined}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder={entry.placeholder}
                autoComplete={entry.isSecret ? "new-password" : "off"}
                autoFocus
                required={entry.isSecret}
                disabled={locked}
                className="mt-1.5 bg-card"
              />
            )}
          </label>
          <Button type="submit" size="sm" disabled={save.isPending || (entry.isSecret && (!ready || !draft.trim()))}>{save.isPending ? "Saving…" : "Save"}</Button>
          {locked && <p className="w-full text-[13px] text-destructive">Secrets can't be saved until TOKEN_ENCRYPTION_KEY is set on the server.</p>}
        </form>
      )}
      <Ask
        open={asking}
        onOpenChange={setAsking}
        reason="none"
        destructive={entry.keyName === "RAZORPAY_LIVE"}
        title={`Turn ${entry.label} ${on ? "off" : "on"}?`}
        text={<>{entry.description} The change works straight away, for everyone.</>}
        action={on ? "Turn off" : "Turn on"}
        pending={save.isPending}
        onConfirm={() => save.mutate({ keyName: entry.keyName, value: on ? "false" : "true" })}
      />
    </li>
  );
}
