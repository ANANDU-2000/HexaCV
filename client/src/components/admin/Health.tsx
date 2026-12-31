import { CheckCircle2, CircleAlert, CircleX, Database, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { DynamicLoader, SpinnerRing } from "@/shared/ui/DynamicLoader";
import { Card, muted, State } from "./parts";

const MARK = {
  ok: { icon: CheckCircle2, label: "OK", cls: "text-[color:var(--verified-green)]", badge: "bg-success-soft text-success" },
  warn: { icon: CircleAlert, label: "Check", cls: "text-[color:var(--warning)]", badge: "bg-warning-soft text-warning" },
  fail: { icon: CircleX, label: "Action needed", cls: "text-destructive", badge: "bg-destructive/10 text-destructive" },
};

export default function Health() {
  const health = trpc.admin.health.useQuery();
  const dbStatus = trpc.admin.dbStatus.useQuery();
  const keys = trpc.admin.keys.useQuery();
  const test = trpc.admin.testKey.useMutation({
    onSuccess: result => (result.success ? toast.success(result.message) : toast.error(result.message)),
    onError: error => toast.error(error.message),
  });

  return (
    <div className="space-y-5">
      {dbStatus.data && (
        <div className="hx-card flex flex-wrap items-center justify-between gap-4 border border-border-subtle bg-card p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-soft text-primary" aria-hidden>
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Active backend connection</p>
              <p className="text-[16px] font-semibold tracking-[-0.015em] text-foreground">{dbStatus.data.label}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[13px] tabular-nums">
            <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-foreground/80">
              {dbStatus.data.projectId ?? "default"}
            </span>
            <span className="font-semibold text-[color:var(--verified-green)]">
              {dbStatus.data.latencyMs === null ? "Offline" : `${dbStatus.data.latencyMs}ms`}
            </span>
          </div>
        </div>
      )}

      <Card
        title="System checks"
        description="Live verification across Firebase DB, encryption vault, AI gateway, payments, OAuth and job boards."
        action={
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px]"
            onClick={() => {
              void health.refetch();
              void dbStatus.refetch();
            }}
          >
            {health.isFetching ? <SpinnerRing size={13} className="mr-1.5" /> : null}
            Check again
          </Button>
        }
      >
        <State
          query={health}
          loadingLabels={[
            "Pinging Firebase backend…",
            "Checking AI, payments & OAuth…",
            "Inspecting job board health…",
          ]}
        >
          <ul className="divide-y divide-border-subtle">
            {health.data?.map(check => {
              const mark = MARK[check.state];
              return (
                <li key={check.name} className="flex items-start justify-between gap-4 py-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <mark.icon className={`mt-0.5 h-4 w-4 shrink-0 ${mark.cls}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-foreground">{check.name}</p>
                      <p className={`${muted} break-words`}>{check.detail}</p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${mark.badge}`}>
                    {mark.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </State>
      </Card>

      <Card
        title="Quick key checks"
        description="Manage, rotate, and encrypt all keys directly inside Config & Keys."
        action={
          <Link
            href="/admin?tab=config"
            className="rounded-lg inline-flex h-9 pointer-coarse:h-11 items-center gap-1.5 bg-primary px-3.5 text-[13px] font-medium text-primary-foreground no-underline hover:bg-[var(--primary-hover)]"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            Open Config &amp; Keys
          </Link>
        }
      >
        <State
          query={keys}
          loadingLabels={["Reading key status metadata…"]}
        >
          {keys.data ? (
            <ul className="divide-y divide-border-subtle">
              {keys.data.map(key => (
                <li key={key.keyName} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-foreground">{key.label}</p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {key.keyName} · {key.isConfigured ? "configured" : "not set"}
                    </p>
                  </div>
                  {key.isConfigured && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px]"
                      disabled={test.isPending}
                      onClick={() => test.mutate({ keyName: key.keyName })}
                    >
                      {test.isPending ? <SpinnerRing size={13} className="mr-1.5" /> : null}
                      Test
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <DynamicLoader labels={["Fetching key checks…"]} compact />
          )}
        </State>
      </Card>
    </div>
  );
}
