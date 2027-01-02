/** Hexa filling a form, while it happens: the real steps, the real seconds and the CV it adds. */
import CvPages from "@/components/CvPages";
import { useApplicationPage } from "@/components/home/useApplicationPage";
import { Hexa } from "@/components/landing/Characters";
import { shortCompany } from "@/lib/agentHome";
import { clockSince, formSteps } from "@/lib/formSteps";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import type { Step } from "@/lib/desk";
import type { FormLive } from "@shared/cloudApply";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";

/** Ticks once a second while a form is running. */
export function useSince(since: string | undefined) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!since) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return since ? clockSince(since, now) : "";
}

/** Steps on green, one under the other. */
export function StepList({ steps, label, after }: { steps: Step[]; label: string; after?: (i: number) => React.ReactNode }) {
  return (
    <ol aria-label={label} className="grid gap-2.5">
      {steps.map((step, i) => (
        <li key={i} className={cn("flex min-h-6 items-center gap-3", step.state === "now" && "font-bold")}>
          <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", step.state === "done" ? "bg-white text-loud" : step.state === "now" ? "hs-now bg-sun" : "border-2 border-white/60")}>
            {step.state === "done" && <Check className="hx-pop size-4" strokeWidth={3.5} aria-hidden />}
          </span>
          {step.label}
          <span className="sr-only">{step.state === "done" ? "done" : step.state === "now" ? "now" : "not yet"}</span>
          {after?.(i)}
        </li>
      ))}
    </ol>
  );
}

export default function FormWatch({ applicationId, company, live, canLeave }: { applicationId: string; company: string; live: FormLive; canLeave: boolean }) {
  const view = trpc.applications.get.useQuery({ id: applicationId }, { staleTime: 60_000 });
  const page = useApplicationPage(view.data);
  const steps = formSteps(live);
  const added = steps[1].state !== "later";
  return (
    <div data-live-form className="@container overflow-hidden rounded-2xl bg-loud text-white">
      <div className="flex items-center gap-3 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="loud text-balance text-2xl font-extrabold leading-tight">{live.submit ? "Sending to" : "Filling the form at"} {shortCompany(company)}</h3>
          <p className="text-sm">{canLeave ? "You can leave. I carry on." : "Keep this page open."}</p>
        </div>
        <p className="loud shrink-0 text-3xl font-extrabold tabular-nums" role="timer" aria-label="Time so far">{useSince(live.since)}</p>
      </div>
      <div className="grid gap-4 p-4 @md:grid-cols-[minmax(0,1fr)_12rem] @md:items-end @2xl:grid-cols-[minmax(0,1fr)_21rem]">
        <StepList steps={steps} label={`What Hexa is doing at ${company}`} />
        <div className="relative hidden h-48 overflow-hidden rounded-t-md @md:block" aria-hidden>
          {added && page ? (
            <div className="hx-panel-in w-[150%] bg-white"><CvPages layout={page.layout} only={1} flat /></div>
          ) : (
            <Hexa mood="sending" className="mx-auto h-44 w-auto" />
          )}
        </div>
      </div>
      <p className="sr-only" role="status">{steps.find(s => s.state === "now")?.label}</p>
    </div>
  );
}
