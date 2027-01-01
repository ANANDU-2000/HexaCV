/**
 * Fast Apply on a computer: starts the browser extension on the jobs that are
 * applied to on company sites, and writes down what the person submitted there.
 * Shown only when the extension is installed, or can be.
 */
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** Its page in the Chrome Web Store, once it is published there. */
const STORE_URL = "";

type State = {
  running: boolean;
  at: number;
  count: number;
  title: string;
  company: string;
  submitted: { id: string; answers: { label: string; value: string }[] }[];
};

const tell = (message: object) => window.postMessage({ from: "hexacv", ...message }, location.origin);

export default function FastApply({ className }: { className?: string }) {
  const utils = trpc.useUtils();
  const [state, setState] = useState<State | null>(null);
  const count = trpc.fastApply.count.useQuery(undefined, { enabled: !!state || !!STORE_URL, staleTime: 60_000 });
  const kit = trpc.fastApply.kit.useMutation();
  const { mutateAsync: record } = trpc.fastApply.done.useMutation();
  const recording = useRef(new Set<string>());

  useEffect(() => {
    const hear = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin || event.data?.from !== "hexacv-extension" || event.data.type !== "state") return;
      setState(event.data as State);
    };
    window.addEventListener("message", hear);
    tell({ type: "hello" });
    return () => window.removeEventListener("message", hear);
  }, []);

  useEffect(() => {
    const fresh = (state?.submitted ?? []).filter(job => !recording.current.has(job.id));
    if (!fresh.length) return;
    fresh.forEach(job => recording.current.add(job.id));
    void (async () => {
      for (const job of fresh) {
        try {
          await record({ jobId: job.id, answers: job.answers });
          tell({ type: "recorded", id: job.id });
        } catch {
          // The extension keeps it, so it is tried again on the next visit.
          recording.current.delete(job.id);
        }
      }
      await Promise.all([utils.applications.invalidate(), utils.automation.invalidate(), utils.fastApply.invalidate()]);
    })();
  }, [state, record, utils]);

  const ready = count.data ?? 0;
  if (!state ? !STORE_URL || !ready : !state.running && !ready) return null;

  const start = async () => {
    try {
      tell({ type: "start", kit: await kit.mutateAsync() });
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <section aria-label="Fast Apply" className={cn("flex min-h-14 shrink-0 items-center justify-between gap-3 rounded-2xl bg-sun px-4 py-2 text-coal", className)}>
      <p className="min-w-0 text-sm font-medium">
        {state?.running ? (
          <><b className="font-bold">Job {state.at + 1} of {state.count}.</b> {state.title}, {state.company}</>
        ) : (
          <><b className="font-bold">{ready} {ready === 1 ? "job" : "jobs"} ready.</b> Hexa fills each company form. You press Submit.</>
        )}
      </p>
      {state ? (
        !state.running && <Button className="h-10 shrink-0 rounded-full bg-coal px-5 font-bold text-white hover:bg-coal/90" loading={kit.isPending} onClick={start}>Start</Button>
      ) : (
        <Button asChild className="h-10 shrink-0 rounded-full bg-coal px-5 font-bold text-white hover:bg-coal/90"><a href={STORE_URL} target="_blank" rel="noreferrer">Add to Chrome</a></Button>
      )}
    </section>
  );
}
