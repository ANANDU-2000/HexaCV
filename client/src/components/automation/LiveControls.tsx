/** The yes that lets emails go to employers, and the stop that ends everything. Each asks once. */
import { onError } from "@/components/automation/ItemActions";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Confirm } from "@/shared/ui/confirm";
import { clock } from "@shared/automation";
import type { ReactNode } from "react";
import { toast } from "sonner";

type Overview = RouterOutputs["automation"]["overview"];

/** Most emails that can go to employers in a day right now. */
export const liveLimit = ({ rule, settings, plan }: Overview) =>
  Math.max(1, Math.min(rule.dailyLimit, settings.maxDailyLimit, plan.warm, plan.perDay ?? Infinity));

/** `children` is the button. Used while every email is a test. */
export function GoLive({ data, children }: { data: Overview; children: ReactNode }) {
  const utils = trpc.useUtils();
  const go = trpc.automation.goLive.useMutation({
    onSuccess: async () => {
      toast.success("Started. I'll send to jobs that fit you.");
      await Promise.all([utils.automation.invalidate(), utils.applications.invalidate()]);
    },
    onError,
  });
  const { rule, settings } = data;
  return (
    <Confirm
      title="Send to employers?"
      text={`I email your CV to employers from your Gmail without asking each time. Up to ${liveLimit(data)} a day, ${clock(rule.startTime)} to ${clock(rule.endTime)}. Each email waits at least ${settings.delayMinutes} minutes, so you can stop it. Tests still waiting are cancelled.`}
      action="Yes, send to employers"
      cancel="Not now"
      onConfirm={() => !go.isPending && go.mutate({ consent: true })}
    >
      {children}
    </Confirm>
  );
}

/** `children` is the button. */
export function StopAll({ children }: { children: ReactNode }) {
  const utils = trpc.useUtils();
  const stop = trpc.automation.stop.useMutation({
    onSuccess: async ({ cancelled }) => {
      toast.success(cancelled ? `Stopped. ${cancelled} waiting ${cancelled === 1 ? "email" : "emails"} cancelled.` : "Stopped. Nothing more goes out.");
      await Promise.all([utils.automation.invalidate(), utils.applications.invalidate()]);
    },
    onError,
  });
  return (
    <Confirm
      title="Stop everything?"
      text="Every email still waiting is cancelled and won't be queued again. Sent emails can't be recalled. To rest for a while, use Pause."
      action="Stop all"
      onConfirm={() => !stop.isPending && stop.mutate()}
    >
      {children}
    </Confirm>
  );
}
