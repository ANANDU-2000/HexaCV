import { CheckCircle2, CircleAlert, CircleX } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Block, muted, State, Table } from "./parts";

const MARK = {
  ok: { icon: CheckCircle2, label: "OK", variant: "success" },
  warn: { icon: CircleAlert, label: "Check", variant: "warning" },
  fail: { icon: CircleX, label: "Failing", variant: "danger" },
} as const;

export default function Health() {
  const health = trpc.admin.health.useQuery();
  const keys = trpc.admin.keys.useQuery();
  const test = trpc.admin.testKey.useMutation({
    onSuccess: result =>
      result.success
        ? toast.success(result.message)
        : toast.error(result.message),
    onError: error => toast.error(error.message),
  });
  return (
    <div>
      <Block
        title="Checks"
        action={
          <Button
            variant="outline"
            className="h-11"
            onClick={() => health.refetch()}
          >
            Check again
          </Button>
        }
      >
        <State query={health}>
          <Table
            caption="Checks"
            head={["Check", "State", "Detail"]}
            rows={(health.data ?? []).map(check => {
              const mark = MARK[check.state];
              return {
                id: check.name,
                cells: [
                  check.name,
                  <Badge variant={mark.variant}>
                    <mark.icon aria-hidden /> {mark.label}
                  </Badge>,
                  check.detail,
                ],
              };
            })}
          />
        </State>
      </Block>
      <Block title="Server keys">
        <p className={`${muted} mb-3`}>
          Keys are set in Firebase Secret Manager. Their values are never shown
          here.
        </p>
        <State query={keys}>
          <Table
            caption="Server keys"
            head={["Key", "Name", "State", ""]}
            rows={(keys.data ?? []).map(key => ({
              id: key.keyName,
              cells: [
                key.label,
                key.keyName,
                <Badge variant={key.isConfigured ? "success" : "neutral"}>
                  {key.isConfigured ? "Set" : "Not set"}
                </Badge>,
                key.isConfigured && (
                  <Button
                    variant="outline"
                    className="h-11"
                    aria-label={`Test ${key.label}`}
                    disabled={test.isPending}
                    onClick={() => test.mutate({ keyName: key.keyName })}
                  >
                    Test
                  </Button>
                ),
              ],
            }))}
          />
        </State>
      </Block>
    </div>
  );
}
