/** What a person can do with one application email, wherever it is listed. */
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import type { QueueItem } from "@shared/automation";
import { toast } from "sonner";

/** Field checks come back as a list; show the first message of it. */
export const onError = (error: { message: string }) =>
  toast.error(error.message.match(/"message":\s*"([^"]+)"/)?.[1] ?? error.message);

export default function ItemActions({ item, children }: { item: QueueItem; children?: React.ReactNode }) {
  const utils = trpc.useUtils();
  const options = {
    onSuccess: () => {
      void utils.automation.invalidate();
      void utils.applications.invalidate();
    },
    onError,
  };
  const cancel = trpc.automation.cancel.useMutation(options);
  const retry = trpc.automation.retry.useMutation(options);
  const resolve = trpc.automation.resolve.useMutation(options);
  const confirm = trpc.automation.confirm.useMutation(options);
  const bounced = trpc.automation.bounced.useMutation(options);
  const replied = trpc.applications.save.useMutation({
    ...options,
    onSuccess: () => {
      toast.success("Marked as replied.");
      options.onSuccess();
    },
  });

  const button = (label: string, run: () => void, busy: boolean, primary = false) => (
    <Button type="button" variant={primary ? "default" : "outline"} className="h-11" disabled={busy} onClick={run}>
      {label}
    </Button>
  );

  return (
    <div className="flex flex-wrap gap-2 empty:hidden">
      {item.status === "confirm" && (
        <>
          {button("Yes, send it", () => confirm.mutate({ id: item.id }), confirm.isPending, true)}
          {button("Don't send", () => cancel.mutate({ id: item.id }), cancel.isPending)}
        </>
      )}
      {item.status === "scheduled" && button("Don't send", () => cancel.mutate({ id: item.id }), cancel.isPending)}
      {item.status === "failed" && button("Try again", () => retry.mutate({ id: item.id }), retry.isPending)}
      {item.status === "check" && (
        <>
          {button("It's in my Sent folder", () => resolve.mutate({ id: item.id, sent: true }), resolve.isPending)}
          {button("Not there, send again", () => resolve.mutate({ id: item.id, sent: false }), resolve.isPending)}
        </>
      )}
      {item.status === "sent" && !item.test && !item.bouncedAt && (
        <>
          {button("They replied", () => replied.mutate({ id: item.applicationId, status: "replied" }), replied.isPending)}
          {button("It bounced", () => bounced.mutate({ id: item.id }), bounced.isPending)}
        </>
      )}
      {children}
    </div>
  );
}
