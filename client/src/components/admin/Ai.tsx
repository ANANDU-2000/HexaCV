import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { selectClass } from "@/components/jobs/parts";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Block, muted, Stat, State, Stats, Table } from "./parts";

type Route = {
  id: string;
  stage: string;
  tier: string;
  provider: string;
  model: string;
  rpmLimit: number;
  rpdLimit: number;
  priority: number;
};

function RouteRow({ route }: { route: Route }) {
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<Route | null>(null);
  const save = trpc.admin.setModelRoute.useMutation({
    onSuccess: () => {
      toast.success("Model route saved.");
      setDraft(null);
      void utils.admin.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const number = (key: "priority" | "rpmLimit" | "rpdLimit", label: string) =>
    draft && (
      <label className="text-sm font-medium">
        {label}
        <Input
          type="number"
          value={draft[key]}
          onChange={e => setDraft({ ...draft, [key]: Number(e.target.value) })}
          className="mt-1 h-11 w-28"
        />
      </label>
    );
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 text-sm">
          <p className="break-all font-medium">{route.model}</p>
          <p className="text-muted-foreground">
            {route.stage} stage, {route.tier} tier, through {route.provider}
          </p>
          <p className="text-muted-foreground">
            Priority {route.priority}. Up to {route.rpmLimit} a minute and{" "}
            {route.rpdLimit} a day.
          </p>
        </div>
        {!draft && (
          <Button
            variant="outline"
            className="h-11"
            aria-label={`Edit the ${route.stage} route, ${route.tier} tier`}
            onClick={() => setDraft(route)}
          >
            Edit
          </Button>
        )}
      </div>
      {draft && (
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={e => {
            e.preventDefault();
            const {
              id,
              stage,
              tier,
              provider,
              model,
              rpmLimit,
              rpdLimit,
              priority,
            } = draft;
            save.mutate({
              id,
              stage,
              tier,
              provider,
              model,
              rpmLimit,
              rpdLimit,
              priority,
            });
          }}
        >
          <label className="min-w-0 flex-1 basis-56 text-sm font-medium">
            Model
            <Input
              value={draft.model}
              onChange={e => setDraft({ ...draft, model: e.target.value })}
              className="mt-1 h-11"
              required
            />
          </label>
          {number("priority", "Priority")}
          {number("rpmLimit", "Per minute")}
          {number("rpdLimit", "Per day")}
          <Button type="submit" className="h-11" disabled={save.isPending}>
            Save
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-11"
            onClick={() => setDraft(null)}
          >
            Cancel
          </Button>
        </form>
      )}
    </li>
  );
}

/** Checked on a two-page CV in December 2026: all of these read it completely. */
const MODELS = [
  {
    id: "deepseek/deepseek-v4.1-flash",
    label: "DeepSeek V4.1 Flash (cheapest)",
  },
  {
    id: "google/gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite (fastest)",
  },
  {
    id: "google/gemini-3.8-flash",
    label: "Gemini 3.8 Flash (better writing, costs more)",
  },
  {
    id: "google/gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen (premium, slowest)",
  },
];

/** Each choice covers the routing stages that do that job. */
const JOBS = [
  { label: "Reading an uploaded CV", stages: ["extract"] },
  {
    label: "Writing CVs, emails and advice",
    stages: ["default", "rewrite", "target"],
  },
];

function ModelPicker({ routes }: { routes: Route[] }) {
  const utils = trpc.useUtils();
  const save = trpc.admin.setModelRoute.useMutation({
    onError: error => toast.error(error.message),
  });
  const choose = async (stages: string[], model: string) => {
    for (const {
      id,
      stage,
      tier,
      provider,
      rpmLimit,
      rpdLimit,
      priority,
    } of routes.filter(r => stages.includes(r.stage))) {
      await save.mutateAsync({
        id,
        stage,
        tier,
        provider,
        model,
        rpmLimit,
        rpdLimit,
        priority,
      });
    }
    toast.success("Model saved.");
    void utils.admin.invalidate();
  };
  return (
    <Block title="AI model">
      <div className="grid gap-3 sm:grid-cols-2">
        {JOBS.map(job => {
          const current =
            routes.find(r => r.stage === job.stages[0])?.model ?? "";
          return (
            <label key={job.label} className="text-sm font-medium">
              {job.label}
              <select
                className={`mt-1 w-full font-normal ${selectClass}`}
                value={current}
                disabled={save.isPending}
                onChange={e =>
                  void choose(job.stages, e.target.value).catch(() => undefined)
                }
              >
                {!MODELS.some(m => m.id === current) && (
                  <option value={current}>{current}</option>
                )}
                {MODELS.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      <p className={`mt-2 ${muted}`}>
        Models run through OpenRouter. Any other model ID can be set under Model
        routes.
      </p>
    </Block>
  );
}

const FEATURE: Record<string, string> = {
  career_chat: "Career assistant",
  career_roadmap: "Learning roadmaps",
  interview_questions: "Interview questions",
  interview_evaluate: "Interview feedback",
  application_tailor: "Application drafts",
  cover_letter_generator: "Cover letters",
  job_match_explain: "Job match explanations",
  extract: "Resume parsing",
  application_email: "Application emails",
  target: "Checking CVs and emails",
};

function Features() {
  const [days, setDays] = useState(7);
  const query = trpc.admin.featureUsage.useQuery({ days });
  const data = query.data;
  return (
    <Block
      title="AI use by feature"
      action={
        <label className="flex items-center gap-2 text-sm font-medium">
          Period
          <select
            className={selectClass}
            value={days}
            onChange={e => setDays(Number(e.target.value))}
          >
            <option value={1}>Today</option>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
          </select>
        </label>
      }
    >
      <State
        query={query}
        empty={data?.features.length === 0 && "No AI calls in this period."}
      >
        {data && (
          <>
            <Stats>
              <Stat
                label="AI cost per application"
                value={
                  data.applications.count
                    ? `$${data.applications.averageUsd.toFixed(4)}`
                    : "None yet"
                }
                note={
                  data.applications.count
                    ? `Average of ${data.applications.count}; the highest was $${data.applications.highestUsd.toFixed(4)}`
                    : "No applications were written in this period"
                }
              />
              <Stat
                label="Spent on applications"
                value={`$${data.applications.costUsd.toFixed(4)}`}
                note="Estimate, all their AI calls"
              />
            </Stats>
            {data.applications.unlinkedCalls > 0 && (
              <p className={muted}>
                {data.applications.unlinkedCalls} earlier writing calls were not
                linked to an application and are not in the average.
              </p>
            )}
            <p className={`mt-4 ${muted}`}>
              Started in this period: {data.created.chats} chats,{" "}
              {data.created.interviews} interview sets, {data.created.roadmaps}{" "}
              roadmaps.
            </p>
            <div className="mt-6">
              <Table
                caption="AI use by feature"
                head={["Feature", "Calls", "Failed", "People", "Cost"]}
                rows={data.features.map(f => ({
                  id: f.stage,
                  cells: [
                    FEATURE[f.stage] ?? f.stage,
                    f.calls,
                    f.failed,
                    f.users,
                    `$${f.costUsd.toFixed(4)}`,
                  ],
                }))}
              />
            </div>
            <h3 className="mb-3 mt-8 font-semibold">Each day (UTC)</h3>
            <Table
              caption="AI use each day"
              head={["Day", "Calls", "Failed", "Cost"]}
              rows={data.daily.map(d => ({
                id: d.date,
                cells: [d.date, d.calls, d.failed, `$${d.costUsd.toFixed(4)}`],
              }))}
            />
          </>
        )}
      </State>
    </Block>
  );
}

export default function Ai() {
  const utils = trpc.useUtils();
  const query = trpc.admin.usage.useQuery(undefined, {
    refetchInterval: 30_000,
  });
  const pause = trpc.admin.setAiPaused.useMutation({
    onSuccess: result => {
      toast.success(result.aiPaused ? "AI is paused." : "AI is on.");
      void utils.admin.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const data = query.data;
  return (
    <State query={query}>
      {data && (
        <div>
          <div className="pb-8">
            <Stats>
              <Stat label="Calls today" value={data.totals.callsToday} />
              <Stat
                label="Cost today (estimate)"
                value={`$${Number(data.totals.spendUsdToday).toFixed(4)}`}
              />
            </Stats>
          </div>
          <Block
            title={data.aiPaused ? "AI is paused" : "AI is on"}
            action={
              <Button
                variant={data.aiPaused ? "default" : "destructive"}
                className="h-11"
                disabled={pause.isPending}
                onClick={() => pause.mutate({ paused: !data.aiPaused })}
              >
                {data.aiPaused ? "Resume AI" : "Pause AI"}
              </Button>
            }
          >
            <p className={muted}>
              Pausing stops every AI feature. No credits are used while paused.
            </p>
          </Block>
          <ModelPicker routes={data.routes} />
          <Features />
          <Block title="Model routes">
            <ul className="divide-y divide-border">
              {data.routes.map(route => (
                <RouteRow key={route.id} route={route} />
              ))}
            </ul>
          </Block>
          <Block title="Models used today">
            {data.models.length ? (
              <Table
                caption="Models used today"
                head={["Model", "Cost", "Calls", "State"]}
                rows={data.models.map(model => ({
                  id: model.model,
                  cells: [
                    model.model,
                    `$${model.spendUsdToday}`,
                    `${model.rpd} of ${model.rpdLimit}`,
                    model.circuitOpen ? (
                      <Badge variant="danger">
                        Stopped after repeated errors
                      </Badge>
                    ) : (
                      <Badge variant="success">Working</Badge>
                    ),
                  ],
                }))}
              />
            ) : (
              <p className={muted}>No model has been used today.</p>
            )}
          </Block>
        </div>
      )}
    </State>
  );
}
