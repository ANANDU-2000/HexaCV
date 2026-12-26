/** Compare your skills with one job or a role, then plan 30, 60 and 90 days. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { hint, panel } from "@/components/career/Page";
import { Chip, selectClass } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { IMPORTANCE_LABEL } from "@shared/gaps";
import { resourcesFor } from "@shared/learning";
import { useState } from "react";
import { toast } from "sonner";
import { useSearch } from "wouter";

type Target = { jobId: string } | { role: string };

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
              <p className={hint}>From {gaps.data.listings} {gaps.data.listings === 1 ? "listing" : "listings"}.</p>
              <ul className="mt-3 divide-y divide-border">
                {gaps.data.gaps.map(gap => (
                  <li key={gap.skill} className="py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={gap.have ? "have" : "missing"}>{gap.skill}</Chip>
                      <span className="font-medium">{gap.have ? "On your profile" : IMPORTANCE_LABEL[gap.importance]}</span>
                      <span className={hint}>{gap.evidence}</span>
                    </div>
                    {!gap.have &&
                      resourcesFor(gap.skill).map(r => (
                        <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block underline">
                          Learn: {r.title}
                        </a>
                      ))}
                  </li>
                ))}
              </ul>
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
            <progress className="mt-2 h-2 w-full accent-primary" max={all.length} value={done} aria-label="Plan progress" />
            {plan.phases.map(phase => (
              <fieldset key={phase.days} className="mt-3">
                <legend className="text-sm font-semibold">By day {phase.days}</legend>
                {phase.activities.map(a => (
                  <label key={a.id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-primary"
                      checked={a.done}
                      onChange={e => tick.mutate({ id: plan.id, activityId: a.id, done: e.target.checked })}
                    />
                    <span>
                      <span className="font-medium">{a.title}</span> <span className={hint}>({a.skill})</span>
                      {a.detail && <span className={`block ${hint}`}>{a.detail}</span>}
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
            <Button variant="ghost" className="mt-2 h-11 text-muted-foreground" onClick={() => confirm("Delete this plan?") && remove.mutate({ id: plan.id })}>
              Delete plan
            </Button>
          </section>
        );
      })}
    </Page>
  );
}
