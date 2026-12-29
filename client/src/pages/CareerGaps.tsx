/** Compare your skills with one job or a role, then plan 30, 60 and 90 days. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { bar, hint, panel } from "@/components/career/Page";
import { Chip, selectClass } from "@/components/jobs/parts";
import { currentPhase } from "@/lib/careerFlow";
import { trpc } from "@/lib/trpc";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { IMPORTANCE_LABEL } from "@shared/gaps";
import type { Phase } from "@shared/career";
import { resourcesFor } from "@shared/learning";
import { useState } from "react";
import { toast } from "sonner";
import { useSearch } from "wouter";

type Target = { jobId: string } | { role: string };

/** A block of the plan. It opens or stays shut as the person leaves it. */
function PlanPhase({ phase, startOpen, onTick }: { phase: Phase; startOpen: boolean; onTick: (activityId: string, done: boolean) => void }) {
  const [open, setOpen] = useState(startOpen);
  const done = phase.activities.filter(a => a.done).length;
  return (
    <details className="mt-3 border-t border-border" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm">
        <span className="font-semibold">By day {phase.days}</span>
        <span className="text-muted-foreground">, {done} of {phase.activities.length} done</span>
      </summary>
      {phase.activities.map(a => (
        <label key={a.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={a.done} onChange={e => onTick(a.id, e.target.checked)} />
          <span>
            <span className="font-medium">{a.title}</span> <span className={hint}>({a.skill})</span>
            {a.detail && <span className={`block ${hint}`}>{a.detail}</span>}
          </span>
        </label>
      ))}
    </details>
  );
}

export default function CareerGaps() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const asked = new URLSearchParams(useSearch()).get("job");
  const [role, setRole] = useState("");
  const [target, setTarget] = useState<Target | null>(asked ? { jobId: asked } : null);
  const saved = trpc.jobs.saved.useQuery(undefined, { enabled: !!user });
  const gaps = trpc.career.gaps.useQuery(target!, { enabled: !!user && !!target });
  const roadmaps = trpc.career.roadmaps.useQuery(undefined, { enabled: !!user });
  const onError = (error: { message: string }) => toast.error(error.message);
  const refresh = () => utils.career.roadmaps.invalidate();
  const create = trpc.career.createRoadmap.useMutation({
    onSuccess: () => {
      toast.success("Your plan is ready below.");
      void utils.credits.invalidate();
      return refresh();
    },
    onError,
  });
  const tick = trpc.career.setActivityDone.useMutation({ onSuccess: refresh, onError });
  const remove = trpc.career.deleteRoadmap.useMutation({ onSuccess: refresh, onError });
  const missing = gaps.data?.gaps.filter(g => !g.have) ?? [];
  const have = gaps.data?.gaps.filter(g => g.have) ?? [];

  return (
    <Page title="Career gap analysis" intro="See which skills a job or role asks for that you don't list yet. The comparison is free.">
      <section className={panel}>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={e => {
            e.preventDefault();
            if (role.trim().length >= 2) setTarget({ role: role.trim() });
          }}
        >
          <Input aria-label="Target role" className="h-11" maxLength={60} placeholder="A role, such as Frontend Developer" value={role} onChange={e => setRole(e.target.value)} />
          <Button type="submit" className="h-11">Compare</Button>
        </form>
        {!!saved.data?.length && (
          <label className={`mt-3 flex flex-col gap-1 ${hint}`}>
            Or a saved job
            <select
              className={selectClass}
              value={target && "jobId" in target ? target.jobId : ""}
              onChange={e => e.target.value && setTarget({ jobId: e.target.value })}
            >
              <option value="">Choose</option>
              {saved.data.filter(j => j.open).map(j => (
                <option key={j.jobId} value={j.jobId}>{j.title} at {j.company}</option>
              ))}
            </select>
          </label>
        )}
      </section>

      {gaps.isError && <p className="text-sm">{gaps.error.message}</p>}
      {gaps.data && (
        <section className={panel}>
          <h2 className="font-display text-xl">{gaps.data.target || "That job is no longer listed"}</h2>
          {!gaps.data.gaps.length ? (
            <p className={`mt-2 ${hint}`}>No named skills found in current listings for this.</p>
          ) : (
            <>
              <p className="mt-1 text-sm font-semibold">
                You list {have.length} of {gaps.data.gaps.length} {gaps.data.gaps.length === 1 ? "skill" : "skills"}
              </p>
              <progress className={`my-1 ${bar}`} max={gaps.data.gaps.length} value={have.length} aria-label="Skills you already list" />
              <p className={hint}>From {gaps.data.listings} {gaps.data.listings === 1 ? "listing" : "listings"}.</p>
              {!!missing.length && <h3 className="mt-3 text-sm font-semibold">Not on your profile</h3>}
              <ul className="divide-y divide-border">
                {missing.map(gap => (
                  <li key={gap.skill} className="py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone="missing">{gap.skill}</Chip>
                      <span className="font-medium">{IMPORTANCE_LABEL[gap.importance]}</span>
                      <span className={hint}>{gap.evidence}</span>
                    </div>
                    {resourcesFor(gap.skill).map(r => (
                      <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block underline">
                        Learn: {r.title}
                      </a>
                    ))}
                  </li>
                ))}
              </ul>
              {!!have.length && (
                <>
                  <h3 className="mt-3 text-sm font-semibold">Already on your profile</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {have.map(gap => <li key={gap.skill}><Chip tone="have">{gap.skill}</Chip></li>)}
                  </ul>
                </>
              )}
              {!!missing.length && (
                <>
                  <Button className="mt-3 h-11" disabled={create.isPending} onClick={() => target && create.mutate(target)}>
                    {create.isPending ? "Writing your plan…" : "Make a 30, 60 and 90-day plan"}
                  </Button>
                  <p className={`mt-1 ${hint}`}>Uses 1 credit. AI writes the plan; check it against your own judgement.</p>
                </>
              )}
            </>
          )}
        </section>
      )}

      {roadmaps.data?.map(plan => {
        const all = plan.phases.flatMap(p => p.activities);
        const done = all.filter(a => a.done).length;
        return (
          <section key={plan.id} className={panel}>
            <h2 className="font-display text-xl">{plan.target}</h2>
            <p className={hint}>{done} of {all.length} done</p>
            <progress className={`mt-2 ${bar}`} max={all.length} value={done} aria-label="Plan progress" />
            {plan.phases.map(phase => (
              <PlanPhase
                key={phase.days}
                phase={phase}
                startOpen={phase.days === currentPhase(plan.phases)}
                onTick={(activityId, done) => tick.mutate({ id: plan.id, activityId, done })}
              />
            ))}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="mt-2 h-11 text-muted-foreground">Delete plan</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this plan?</AlertDialogTitle>
                  <AlertDialogDescription>The plan for {plan.target} and what you ticked off will be removed.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate({ id: plan.id })}>Delete plan</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </section>
        );
      })}
    </Page>
  );
}
