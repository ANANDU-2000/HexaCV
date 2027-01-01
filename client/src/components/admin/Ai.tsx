import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Card, muted, Stat, State } from "./parts";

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
      <label className="text-xs font-semibold">
        {label}
        <Input type="number" value={draft[key]} onChange={e => setDraft({ ...draft, [key]: Number(e.target.value) })} className="mt-1 min-h-11 w-28" />
      </label>
    );
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="break-all text-sm font-semibold">{route.model}</p>
          <p className={muted}>
            {route.provider} · {route.stage} · {route.tier} · priority {route.priority} · {route.rpmLimit}/min, {route.rpdLimit}/day
          </p>
        </div>
        {!draft && (
          <Button variant="ghost" className="min-h-11" onClick={() => setDraft(route)}>
            Edit
          </Button>
        )}
      </div>
      {draft && (
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={e => {
            e.preventDefault();
            const { id, stage, tier, provider, model, rpmLimit, rpdLimit, priority } = draft;
            save.mutate({ id, stage, tier, provider, model, rpmLimit, rpdLimit, priority });
          }}
        >
          <label className="min-w-0 flex-1 basis-56 text-xs font-semibold">
            Model
            <Input value={draft.model} onChange={e => setDraft({ ...draft, model: e.target.value })} className="mt-1 min-h-11" required />
          </label>
          {number("priority", "Priority")}
          {number("rpmLimit", "Per minute")}
          {number("rpdLimit", "Per day")}
          <Button type="submit" className="min-h-11" disabled={save.isPending}>Save</Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setDraft(null)}>Cancel</Button>
        </form>
      )}
    </li>
  );
}

/** Checked on a two-page CV in December 2026: all of these read it completely. */
const MODELS = [
  { id: "deepseek/deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash (cheapest)" },
  { id: "google/gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (fastest)" },
  { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash (better writing, costs more)" },
  { id: "google/gemini-4-hydrogen", label: "Gemini 4 Hydrogen (premium, slowest)" },
];

/** Each choice covers the routing stages that do that job. */
const JOBS = [
  { label: "Reading an uploaded CV", stages: ["extract"] },
  { label: "Writing CVs, emails and advice", stages: ["default", "rewrite", "target"] },
];

function ModelPicker({ routes }: { routes: Route[] }) {
  const utils = trpc.useUtils();
  const save = trpc.admin.setModelRoute.useMutation({ onError: error => toast.error(error.message) });
  const choose = async (stages: string[], model: string) => {
    for (const { id, stage, tier, provider, rpmLimit, rpdLimit, priority } of routes.filter(r => stages.includes(r.stage))) {
      await save.mutateAsync({ id, stage, tier, provider, model, rpmLimit, rpdLimit, priority });
    }
    toast.success("Model saved.");
    void utils.admin.invalidate();
  };
  return (
    <Card title="AI model">
      <div className="grid gap-3 sm:grid-cols-2">
        {JOBS.map(job => {
          const current = routes.find(r => r.stage === job.stages[0])?.model ?? "";
          return (
            <label key={job.label} className="text-sm font-semibold">
              {job.label}
              <select
                className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-2"
                value={current}
                disabled={save.isPending}
                onChange={e => void choose(job.stages, e.target.value).catch(() => undefined)}
              >
                {!MODELS.some(m => m.id === current) && <option value={current}>{current}</option>}
                {MODELS.map(m => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      <p className={`mt-2 ${muted}`}>Models run through OpenRouter. Any other model ID can be set under Model routes.</p>
    </Card>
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
    <Card
      title="AI use by feature"
      action={
        <label className="flex items-center gap-2 text-xs font-semibold">
          Period
          <select className="min-h-11 rounded-md border border-border bg-background px-2" value={days} onChange={e => setDays(Number(e.target.value))}>
            <option value={1}>Today</option>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
          </select>
        </label>
      }
    >
      <State query={query} empty={data?.features.length === 0 && "No AI calls in this period."}>
        {data && (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <Stat
                label="AI cost per application"
                value={data.applications.count ? `₹${(data.applications.averageUsd * 90).toFixed(2)}` : "—"}
                note={
                  data.applications.count
                    ? `Average of ${data.applications.count} at ₹90 a dollar, ${data.applications.averageCalls?.toFixed(1) ?? "?"} AI calls each. Highest ₹${(data.applications.highestUsd * 90).toFixed(2)}. Goal: ₹0.50 or less`
                    : "No applications were written in this period"
                }
              />
              <Stat label="Spent on applications" value={`$${data.applications.costUsd.toFixed(4)}`} note="Estimate, all their AI calls" />
            </div>
            {data.applications.unlinkedCalls > 0 && (
              <p className={muted}>
                {data.applications.unlinkedCalls} earlier writing calls were not linked to an application and are not in the average.
              </p>
            )}
            <p className={muted}>
              Started in this period: {data.created.chats} chats, {data.created.interviews} interview sets, {data.created.roadmaps} roadmaps.
            </p>
            <ul className="divide-y divide-border">
              {data.features.map(f => (
                <li key={f.stage} className="py-2 text-sm">
                  <span className="font-semibold">{FEATURE[f.stage] ?? f.stage}</span>
                  <span className={`${muted} block`}>
                    {f.calls} calls · {f.failed} failed · {f.users} {f.users === 1 ? "person" : "people"} · ${f.costUsd.toFixed(4)}
                  </span>
                </li>
              ))}
            </ul>
            <h3 className="mt-3 text-sm font-semibold">Each day (UTC)</h3>
            <ul className="divide-y divide-border">
              {data.daily.map(d => (
                <li key={d.date} className={`${muted} py-1`}>
                  {d.date}: {d.calls} calls, {d.failed} failed, ${d.costUsd.toFixed(4)}
                </li>
              ))}
            </ul>
          </>
        )}
      </State>
    </Card>
  );
}

export default function Ai() {
  const utils = trpc.useUtils();
  const query = trpc.admin.usage.useQuery(undefined, { refetchInterval: 30_000 });
  const pause = trpc.admin.setAiPaused.useMutation({
    onSuccess: result => {
      toast.success(result.aiPaused ? "AI is paused." : "AI is on.");
      void utils.admin.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const data = query.data;
  return (
    <State
      query={query}
      loadingLabels={["Fetching live AI spend & usage…", "Loading OpenRouter model routes…"]}
    >
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Calls today" value={data.totals.callsToday} />
            <Stat label="Cost today (estimate)" value={`$${Number(data.totals.spendUsdToday).toFixed(4)}`} tone="success" />
          </div>
          <Card
            title={data.aiPaused ? "AI is paused" : "AI is on"}
            description="Edit API keys, daily USD ceiling, RPM/RPD caps, and user quotas live in Config & Keys."
            action={
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin?tab=config"
                  className="rounded-lg inline-flex h-9 pointer-coarse:h-11 items-center border border-border bg-card px-3.5 text-[13px] font-medium text-foreground no-underline hover:bg-muted"
                >
                  Keys &amp; quotas
                </Link>
                <Button
                  variant={data.aiPaused ? "default" : "destructive"}
                  className="rounded-lg h-9 pointer-coarse:h-11 px-4 text-[13px]"
                  disabled={pause.isPending}
                  onClick={() => pause.mutate({ paused: !data.aiPaused })}
                >
                  {data.aiPaused ? "Resume AI" : "Pause AI"}
                </Button>
              </div>
            }
          >
            <p className={muted}>Pausing stops every AI feature immediately. No credits are used while paused.</p>
          </Card>
          <ModelPicker routes={data.routes} />
          <Features />
          <Card title="Model routes">
            <ul className="divide-y divide-border">
              {data.routes.map(route => <RouteRow key={route.id} route={route} />)}
            </ul>
          </Card>
          <Card title="Models used today">
            <ul className="divide-y divide-border">
              {data.models.map(model => (
                <li key={model.model} className="py-2 text-sm">
                  <span className="break-all font-semibold">{model.model}</span>
                  <span className={`${muted} block`}>
                    ${model.spendUsdToday} · {model.rpd} of {model.rpdLimit} calls{model.circuitOpen && " · stopped after repeated errors"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </State>
  );
}
