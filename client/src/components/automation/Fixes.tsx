/** Buttons that fix what stopped Auto Apply, and the Gmail connection they share. */
import { GmailConnect } from "@/components/automation/GmailAsk";
import { onError } from "@/components/automation/ItemActions";
import { cn } from "@/lib/utils";
import { noteFix } from "@/lib/homeLog";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";

/** The one button for a problem Auto Apply reports, or nothing when only waiting helps. */
export function FixButton({ note, className }: { note: string; className?: string }) {
  const utils = trpc.useUtils();
  const overview = trpc.automation.overview.useQuery(undefined, { enabled: false }).data;
  const again = trpc.automation.resume.useMutation({
    onSuccess: () => {
      toast.success("Trying again within a few minutes. No credit is used.");
      void utils.automation.invalidate();
    },
    onError,
  });
  const needed = noteFix(note);
  if (!needed) return null;
  // Already put right, so what is left is to start it again.
  const done = needed.kind === "gmail" && overview?.gmail.status === "connected";
  const fix = done ? { kind: "retry" as const, label: "Start again" } : needed;
  const look = cn("h-11 shrink-0 rounded-full", className);
  if (fix.kind === "link") return <Button asChild size="sm" className={look}><Link href={fix.href}>{fix.label}</Link></Button>;
  if (fix.kind === "gmail") return <GmailConnect><Button size="sm" className={look}>{fix.label}</Button></GmailConnect>;
  return <Button size="sm" className={look} loading={again.isPending} onClick={() => again.mutate()}>{fix.label}</Button>;
}

/** Gmail as a plug-in: what it is for, what it can't do, and one button. */
export function GmailCard({ gmail }: { gmail: RouterOutputs["automation"]["overview"]["gmail"] }) {
  const utils = trpc.useUtils();
  const disconnect = trpc.gmail.disconnect.useMutation({ onSuccess: () => utils.automation.invalidate(), onError });
  const on = gmail.status === "connected";
  return (
    <section aria-label="Gmail" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-border bg-card p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted"><Mail className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="font-semibold">
          Gmail <span className={on ? "text-sm text-success" : "text-sm text-muted-foreground"}>{on ? "Connected" : gmail.status === "expired" ? "Access ended" : "Not connected"}</span>
        </h2>
        <p className="break-words text-sm text-muted-foreground">
          {on ? `Sends as ${gmail.email}. ` : "Sends your applications from your own address. "}It can't read your inbox.
        </p>
      </div>
      {on ? (
        <Button variant="outline" className="h-11 rounded-full" loading={disconnect.isPending} onClick={() => disconnect.mutate()}>Disconnect</Button>
      ) : gmail.available ? (
        <GmailConnect><Button className="h-11 rounded-full px-5">{gmail.status === "expired" ? "Connect again" : "Connect"}</Button></GmailConnect>
      ) : (
        <p className="text-sm text-muted-foreground">Not set up on this server yet.</p>
      )}
    </section>
  );
}
