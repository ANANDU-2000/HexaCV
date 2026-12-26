import { CheckCircle2, CircleAlert, CircleX } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Card, muted, State } from "./parts";

const MARK = {
  ok: { icon: CheckCircle2, label: "OK", className: "text-primary" },
  warn: { icon: CircleAlert, label: "Check", className: "text-accent-warm" },
  fail: { icon: CircleX, label: "Failing", className: "text-destructive" },
};

export default function Health() {
  const health = trpc.admin.health.useQuery();
  const keys = trpc.admin.keys.useQuery();
  const test = trpc.admin.testKey.useMutation({
    onSuccess: result => (result.success ? toast.success(result.message) : toast.error(result.message)),
    onError: error => toast.error(error.message),
  });
  return (
    <div className="space-y-4">
      <Card title="Checks" action={<Button variant="outline" className="min-h-11" onClick={() => health.refetch()}>Check again</Button>}>
        <State query={health}>
          <ul className="divide-y divide-border">
            {health.data?.map(check => {
              const mark = MARK[check.state];
              return (
                <li key={check.name} className="flex items-start gap-3 py-2">
                  <mark.icon className={`mt-0.5 h-4 w-4 shrink-0 ${mark.className}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{check.name}: {mark.label}</p>
                    <p className={`${muted} break-words`}>{check.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </State>
      </Card>
      <Card title="Server keys">
        <p className={`${muted} mb-3`}>Keys are set in Firebase Secret Manager. Their values are never shown here.</p>
        <State query={keys}>
          <ul className="divide-y divide-border">
            {keys.data?.map(key => (
              <li key={key.keyName} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{key.label}</p>
                  <p className="break-all text-xs text-muted-foreground">{key.keyName} · {key.isConfigured ? "set" : "not set"}</p>
                </div>
                {key.isConfigured && (
                  <Button variant="ghost" className="min-h-11" disabled={test.isPending} onClick={() => test.mutate({ keyName: key.keyName })}>
                    Test
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </State>
      </Card>
    </div>
  );
}
