/** Compare your skills with one job or a role, then plan 30, 60 and 90 days. */
import { useAuth } from "@/_core/hooks/useAuth";
import Page, { bar, hint } from "@/components/career/Page";
import { Chip } from "@/components/jobs/parts";
import { GrowthArt } from "@/shared/ui/Illustrations";
import { currentPhase } from "@/lib/careerFlow";
import { trpc } from "@/lib/trpc";
import { WithAside } from "@/shared/layout/AppPage";
import { Skeleton } from "@/shared/ui/skeleton";
import { Confirm } from "@/shared/ui/confirm";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { IMPORTANCE_LABEL } from "@shared/gaps";
import type { Phase } from "@shared/career";
import { resourcesFor } from "@shared/learning";
import { ChevronDown, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useSearch } from "wouter";

type Target = { jobId: string } | { role: string };

/** A block of the plan. It opens or stays shut as the person leaves it. */
function PlanPhase({
  phase,
  startOpen,
  onTick,
}: {
  phase: Phase;
  startOpen: boolean;
  onTick: (activityId: string, done: boolean) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const done = phase.activities.filter(a => a.done).length;
  return (
    <details
      className="group border-t border-border"
      open={open}
      onToggle={e => setOpen(e.currentTarget.open)}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
        <h3 className="font-medium">By day {phase.days}</h3>
        <span className={`flex-1 ${hint}`}>
          {done} of {phase.activities.length} done
        </span>
        <ChevronDown
          className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      {phase.activities.map(a => (
        <label
          key={a.id}
          className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm"
        >
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-primary"
            checked={a.done}
            onChange={e => onTick(a.id, e.target.checked)}
          />
          <span>
            <span className="font-medium">{a.title}</span>{" "}
            <span className={hint}>({a.skill})</span>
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
  const [target, setTarget] = useState<Target | null>(
    asked ? { jobId: asked } : null
  );
  const saved = trpc.jobs.saved.useQuery(undefined, { enabled: !!user });
  const gaps = trpc.career.gaps.useQuery(target!, {
    enabled: !!user && !!target,
  });
  const roadmaps = trpc.career.roadmaps.useQuery(undefined, {
    enabled: !!user,
  });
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
  const tick = trpc.career.setActivityDone.useMutation({
    onSuccess: refresh,
    onError,
  });
  const remove = trpc.career.deleteRoadmap.useMutation({
    onSuccess: refresh,
    onError,
  });
  const missing = gaps.data?.gaps.filter(g => !g.have) ?? [];
  const have = gaps.data?.gaps.filter(g => g.have) ?? [];

  const openJobs = saved.data?.filter(j => j.open) ?? [];

  const aside = (
    <>
      <section>
        <h2 className="type-title">Or a saved job</h2>
        {openJobs.length ? (
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {openJobs.map(j => {
              const chosen =
                !!target && "jobId" in target && target.jobId === j.jobId;
              return (
                <li key={j.jobId}>
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => setTarget({ jobId: j.jobId })}
                    className={`min-h-14 w-full border-l-2 py-2 pl-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${chosen ? "border-primary bg-primary-soft" : "border-transparent hover:bg-muted"}`}
                  >
                    <span className="block font-medium">{j.title}</span>
                    <span className="block text-muted-foreground">
                      {j.company}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={`mt-1 ${hint}`}>
            Save a job in{" "}
            <Link href="/jobs" className="font-medium text-primary underline">
              Find Jobs
            </Link>{" "}
            to compare with it here.
          </p>
        )}
      </section>
      <section>
        <h2 className="type-title">Your skills</h2>
        <p className={`mt-1 ${hint}`}>
          The comparison reads the skills on your career profile.
        </p>
        <Link
          href="/profile"
          className="inline-flex h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Edit your profile
        </Link>
      </section>
    </>
  );

  return (
    <Page
      title="Skill gaps"
      intro="See which skills a job or role asks for that you don't list yet. The comparison is free."
    >
      <WithAside aside={aside}>
        <form
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-end"
          onSubmit={e => {
            e.preventDefault();
            if (role.trim().length >= 2) setTarget({ role: role.trim() });
          }}
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
            Target role
            <Input
              className="h-11 font-normal"
              maxLength={60}
              placeholder="A role, such as Frontend Developer"
              value={role}
              onChange={e => setRole(e.target.value)}
            />
          </label>
          <Button
            type="submit"
            variant={missing.length ? "outline" : "default"}
            className="h-11"
          >
            Compare
          </Button>
        </form>

        {!target && roadmaps.data?.length === 0 && (
          <div className="mt-6 flex flex-col items-center rounded-2xl bg-highlight-wash px-6 py-12 text-center">
            <GrowthArt />
            <h2 className="type-title mt-4">Pick a role to start</h2>
            <p className="mt-1 max-w-[46ch] text-muted-foreground">
              You'll see the skills its listings name, which you already have, and why each missing one matters. A 30, 60 and 90-day plan can follow.
            </p>
          </div>
        )}
        {!!target && gaps.isLoading && <Skeleton className="mt-8 h-56" />}
        {gaps.isError && (
          <p role="alert" className="mt-8">
            {gaps.error.message}
          </p>
        )}
        {gaps.data && (
          <section
            className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-7"
            aria-live="polite"
          >
            <h2 className="type-title">
              {gaps.data.target || "That job is no longer listed"}
            </h2>
            {!gaps.data.gaps.length ? (
              <p className="mt-2 text-muted-foreground">
                No named skills found in current listings for this.
              </p>
            ) : (
              <>
                <p className="mt-1">
                  You list {have.length} of {gaps.data.gaps.length}{" "}
                  {gaps.data.gaps.length === 1 ? "skill" : "skills"}, from{" "}
                  {gaps.data.listings}{" "}
                  {gaps.data.listings === 1 ? "listing" : "listings"}.
                </p>
                <progress
                  className={`mt-3 ${bar}`}
                  max={gaps.data.gaps.length}
                  value={have.length}
                  aria-label="Skills you already list"
                />
                {!!missing.length && (
                  <>
                    <h3 className="mt-8 font-semibold">Not on your profile</h3>
                    <ul className="mt-2 divide-y divide-border border-y border-border">
                      {missing.map(gap => (
                        <li
                          key={gap.skill}
                          className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]"
                        >
                          <div>
                            <p className="font-medium">{gap.skill}</p>
                            <p className={hint}>
                              {IMPORTANCE_LABEL[gap.importance]}
                            </p>
                          </div>
                          <div className="text-sm">
                            <p>{gap.evidence}</p>
                            {resourcesFor(gap.skill).map(r => (
                              <a
                                key={r.url}
                                href={r.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary hover:underline"
                              >
                                Learn: {r.title}{" "}
                                <ExternalLink
                                  className="size-3.5"
                                  aria-hidden
                                />
                              </a>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Button
                        className="h-11 w-full sm:w-auto"
                        loading={create.isPending}
                        onClick={() => target && create.mutate(target)}
                      >
                        {create.isPending
                          ? "Writing your plan…"
                          : "Make a 30, 60 and 90-day plan"}
                      </Button>
                      <p className={hint}>
                        Uses 1 credit. AI writes it; use your own judgement.
                      </p>
                    </div>
                  </>
                )}
                {!!have.length && (
                  <>
                    <h3 className="mt-8 font-semibold">
                      Already on your profile
                    </h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {have.map(gap => (
                        <li key={gap.skill}>
                          <Chip tone="have">{gap.skill}</Chip>
                        </li>
                      ))}
                    </ul>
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
            <section key={plan.id} className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="type-title">Plan: {plan.target}</h2>
                  <p className={hint}>
                    {done} of {all.length} done
                  </p>
                </div>
                <Confirm
                  title="Delete this plan?"
                  text={
                    <>
                      The plan for {plan.target} and what you ticked off will be
                      removed.
                    </>
                  }
                  action="Delete plan"
                  onConfirm={() => remove.mutate({ id: plan.id })}
                >
                  <Button
                    variant="ghost"
                    className="h-11 text-muted-foreground"
                  >
                    Delete plan
                  </Button>
                </Confirm>
              </div>
              <progress
                className={`mb-4 mt-3 ${bar}`}
                max={all.length}
                value={done}
                aria-label="Plan progress"
              />
              {plan.phases.map(phase => (
                <PlanPhase
                  key={phase.days}
                  phase={phase}
                  startOpen={phase.days === currentPhase(plan.phases)}
                  onTick={(activityId, done) =>
                    tick.mutate({ id: plan.id, activityId, done })
                  }
                />
              ))}
            </section>
          );
        })}
      </WithAside>
    </Page>
  );
}
