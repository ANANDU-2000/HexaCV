import { useState } from "react";
import {
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { DynamicLoader, SpinnerRing } from "@/shared/ui/DynamicLoader";
import { Input } from "@/shared/ui/input";
import { Card, muted, when } from "./parts";

const CATEGORIES = ["All", "AI & LLM", "Payments", "Email & OAuth", "Jobs & Cron", "Analytics & SEO"] as const;
type CategoryFilter = (typeof CATEGORIES)[number];

type ConfigEntry = {
  keyName: string;
  label: string;
  category: Exclude<CategoryFilter, "All">;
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

const SOURCE_BADGE: Record<ConfigEntry["source"], { label: string; cls: string }> = {
  db: { label: "Firestore DB", cls: "bg-success-soft text-success" },
  env: { label: "Server ENV", cls: "bg-info-soft text-info" },
  default: { label: "Default", cls: "bg-muted text-muted-foreground" },
  none: { label: "Not set", cls: "bg-warning-soft text-warning" },
};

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

function ConfigRow({
  entry,
  encryptionReady,
  onChanged,
}: {
  entry: ConfigEntry;
  encryptionReady: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.isSecret ? "" : (entry.value ?? ""));
  const [testing, setTesting] = useState(false);

  const save = trpc.admin.setConfigValue.useMutation({
    onSuccess: () => {
      toast.success(
        entry.isSecret
          ? `${entry.label} encrypted & applied live.`
          : `${entry.label} saved & applied live.`
      );
      setEditing(false);
      setDraft("");
      onChanged();
    },
    onError: err => toast.error(err.message),
  });

  const clear = trpc.admin.clearConfigValue.useMutation({
    onSuccess: () => {
      toast.success(`${entry.label} reverted to server env/default.`);
      setEditing(false);
      onChanged();
    },
    onError: err => toast.error(err.message),
  });

  const test = trpc.admin.testKey.useMutation({
    onMutate: () => setTesting(true),
    onSettled: () => setTesting(false),
    onSuccess: result =>
      result.success ? toast.success(result.message) : toast.error(result.message),
    onError: err => toast.error(err.message),
  });

  const badge = SOURCE_BADGE[entry.source];
  const isBoolean = entry.inputType === "boolean";
  const boolOn = (entry.value ?? "false") === "true";

  return (
    <li className="py-4 first:pt-1 last:pb-1">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {entry.isSecret && <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />}
            <span className="text-[14.5px] font-semibold tracking-[-0.01em] text-foreground">
              {entry.label}
            </span>
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badge.cls}`}>
              {badge.label}
            </span>
            {entry.isSecret && entry.maskedHint && (
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {entry.maskedHint}
              </span>
            )}
            {!entry.isSecret && !isBoolean && (
              <span className="max-w-[320px] truncate rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground/80">
                {entry.value || "—"}
              </span>
            )}
          </div>

          <p className="text-[13px] leading-relaxed text-muted-foreground">{entry.description}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono">{entry.keyName}</span>
            {entry.updatedAt && (
              <span>
                Updated {when(entry.updatedAt)}
                {entry.updatedBy ? ` by ${entry.updatedBy}` : ""}
              </span>
            )}
            {entry.providerUrl && (
              <a
                href={entry.providerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary no-underline hover:underline"
              >
                Console <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isBoolean ? (
            <button
              type="button"
              role="switch"
              aria-checked={boolOn}
              aria-label={entry.label}
              disabled={save.isPending}
              onClick={() => save.mutate({ keyName: entry.keyName, value: boolOn ? "false" : "true" })}
              className={`hx-press relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                boolOn ? "bg-[color:var(--verified-green)]" : "bg-border"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  boolOn ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          ) : (
            <>
              {TESTABLE.has(entry.keyName) && entry.isConfigured && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={testing}
                  className="rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px]"
                  onClick={() => test.mutate({ keyName: entry.keyName })}
                >
                  {testing ? (
                    <>
                      <SpinnerRing size={13} className="mr-1.5 text-primary" />
                      Testing…
                    </>
                  ) : (
                    <>
                      <Zap className="mr-1.5 h-3 w-3" aria-hidden />
                      Test
                    </>
                  )}
                </Button>
              )}
              {entry.source === "db" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={clear.isPending}
                  title="Remove DB override and fall back to server env/default"
                  className="rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px] text-muted-foreground hover:text-foreground"
                  onClick={() => clear.mutate({ keyName: entry.keyName })}
                >
                  <RotateCcw className="mr-1 h-3 w-3" aria-hidden />
                  Reset
                </Button>
              )}
              <Button
                type="button"
                variant={editing ? "ghost" : "default"}
                size="sm"
                className={`rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px] ${
                  editing ? "" : "bg-primary text-primary-foreground hover:bg-[var(--primary-hover)]"
                }`}
                onClick={() => {
                  setEditing(v => !v);
                  setDraft(entry.isSecret ? "" : (entry.value ?? ""));
                }}
              >
                {editing ? "Close" : entry.isSecret ? (entry.isConfigured ? "Rotate" : "Add key") : "Edit"}
              </Button>
            </>
          )}
        </div>
      </div>

      {editing && !isBoolean && (
        <form
          className="hx-panel-in mt-3 flex flex-wrap items-end gap-2.5 rounded-2xl border border-border-subtle bg-muted/60 p-3.5"
          onSubmit={e => {
            e.preventDefault();
            save.mutate({ keyName: entry.keyName, value: draft });
          }}
        >
          <label className="min-w-0 flex-1 basis-64 text-xs font-medium text-muted-foreground">
            {entry.isSecret
              ? `New ${entry.label} (write-only, encrypted with AES-256-GCM)`
              : `Value for ${entry.label}`}
            {entry.keyName === "GOOGLE_REPORTING_SA_JSON" ? (
              <textarea
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder={entry.placeholder ?? '{"type":"service_account",...}'}
                autoFocus
                required
                rows={5}
                autoComplete="off"
                spellCheck={false}
                disabled={!encryptionReady}
                className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              />
            ) : (
              <Input
                type={entry.isSecret ? "password" : entry.inputType === "number" ? "number" : "text"}
                step={entry.inputType === "number" ? "any" : undefined}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder={entry.placeholder ?? (entry.isSecret ? "Paste new secret value…" : "")}
                autoFocus
                required={entry.isSecret}
                disabled={entry.isSecret && !encryptionReady}
                className="mt-1.5 h-9 rounded-xl bg-background font-mono text-[13px]"
              />
            )}
          </label>
          <Button
            type="submit"
            size="sm"
            disabled={save.isPending || (entry.isSecret && (!encryptionReady || !draft.trim()))}
            className="rounded-lg h-9 pointer-coarse:h-11 bg-primary px-4 text-[13px] text-primary-foreground hover:bg-[var(--primary-hover)]"
          >
            {save.isPending ? (
              <>
                <SpinnerRing size={13} className="mr-1.5" />
                {entry.isSecret ? "Encrypting & saving…" : "Applying live…"}
              </>
            ) : (
              "Save & apply live"
            )}
          </Button>
        </form>
      )}
    </li>
  );
}

export default function ConfigVault() {
  const [category, setCategory] = useState<CategoryFilter>("All");
  const utils = trpc.useUtils();
  const query = trpc.admin.configList.useQuery();

  if (query.isLoading) {
    return (
      <Card>
        <DynamicLoader
          labels={[
            "Connecting to Firebase backend…",
            "Reading encrypted config metadata…",
            "Checking AES-256-GCM master key…",
          ]}
          sublabel="Secret values are never sent back to the browser."
        />
      </Card>
    );
  }

  if (query.error || !query.data) {
    return (
      <div role="alert" className="rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        {query.error?.message ?? "Could not load configuration."}
      </div>
    );
  }

  const { db, encryption, entries } = query.data;
  const filtered = category === "All" ? entries : entries.filter(e => e.category === category);
  const dbOverrides = entries.filter(e => e.source === "db").length;
  const configuredCount = entries.filter(e => e.isConfigured).length;

  return (
    <div className="space-y-5">
      {/* Status strip: DB connection + Encryption + Summary */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="hx-card flex items-start gap-3 border border-border-subtle bg-card p-4">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              db.mode === "firestore"
                ? "bg-success-soft text-success"
                : db.mode === "firestore-emulator"
                  ? "bg-info-soft text-info"
                  : "bg-warning-soft text-warning"
            }`}
            aria-hidden
          >
            <Database className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Database backend</p>
            <p className="truncate text-[14.5px] font-semibold text-foreground">{db.label}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {db.projectId ?? "default"} · {db.latencyMs === null ? "unreachable" : `${db.latencyMs}ms round-trip`}
            </p>
          </div>
        </div>

        <div className="hx-card flex items-start gap-3 border border-border-subtle bg-card p-4">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              encryption.ready ? "bg-success-soft text-success" : "bg-warning-soft text-warning"
            }`}
            aria-hidden
          >
            {encryption.ready ? <ShieldCheck className="h-4.5 w-4.5" /> : <ShieldAlert className="h-4.5 w-4.5" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Secret vault encryption</p>
            <p className="text-[14.5px] font-semibold text-foreground">
              {encryption.ready ? "AES-256-GCM active" : "Master key required"}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {encryption.ready ? "Write-only · zero plaintext API" : "Set TOKEN_ENCRYPTION_KEY in host"}
            </p>
          </div>
        </div>

        <div className="hx-card flex items-start gap-3 border border-border-subtle bg-card p-4">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info" aria-hidden>
            <KeyRound className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Live coverage</p>
            <p className="text-[14.5px] font-semibold text-foreground tabular-nums">
              {configuredCount} of {entries.length} configured
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {dbOverrides} overridden in database
            </p>
          </div>
        </div>
      </div>

      {/* Category underline tabs (Parallel style) + Entries list */}
      <Card
        title="Environment & API keys"
        description="Changes save to Firebase DB and apply live with zero code redeploy. Secrets are encrypted before leaving memory."
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px]"
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? <SpinnerRing size={13} className="mr-1.5" /> : null}
            Refresh
          </Button>
        }
      >
        <div role="tablist" aria-label="Configuration categories" className="mb-4 flex gap-5 overflow-x-auto border-b border-border-subtle">
          {CATEGORIES.map(cat => {
            const active = category === cat;
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`hx-press relative shrink-0 min-h-9 pointer-coarse:min-h-11 text-[13px] font-medium ${
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat}
                {active && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-foreground" aria-hidden />}
              </button>
            );
          })}
        </div>

        <ul className="divide-y divide-border-subtle">
          {filtered.map(entry => (
            <ConfigRow
              key={entry.keyName}
              entry={entry}
              encryptionReady={encryption.ready}
              onChanged={() => void utils.admin.invalidate()}
            />
          ))}
        </ul>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--verified-green)]" aria-hidden />
          <p>
            <strong className="font-medium text-foreground">Bootstrap-only variables stay on the host:</strong>{" "}
            <span className="font-mono">FIREBASE_PROJECT_ID</span>, runtime service account credentials, and{" "}
            <span className="font-mono">TOKEN_ENCRYPTION_KEY</span> must stay in Secret Manager / host env so the server
            can connect to Firebase and decrypt the vault on boot.
          </p>
        </div>
      </Card>

      <p className={muted}>
        Every rotation, setting edit, or reset is written to the Audit Log with the actor and timestamp — never the
        secret value itself.
      </p>
    </div>
  );
}
