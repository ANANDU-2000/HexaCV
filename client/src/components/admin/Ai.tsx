import { useState } from "react";
import { toast } from "sonner";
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

const FEATURE: Record<string, string> = {
  career_chat: "Career assistant",
  career_roadmap: "Learning roadmaps",
  interview_questions: "Interview questions",
  interview_evaluate: "Interview feedback",
  application_tailor: "Application drafts",
  cover_letter_generator: "Cover letters",
  job_match_explain: "Job match explanations",
  extract: "Resume parsing",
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
            <p className={muted}>
              Started in this period: {data.created.chats} chats, {data.created.interviews} interview sets, {data.created.roadmaps} roadmaps.
            </p>
            <ul className="divide-y divide-border">
              {data.features.map(f => (
                <li key={f.stage} className="py-2 text-sm">
                  <span className="font-semibold">{FEATURE[f.stage] ?? f.stage}</span>
                  <span className={`${muted} block`}>
                    {f.calls} calls · {f.failed} failed · {f.users} people · ${f.costUsd.toFixed(4)}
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
    <State query={query}>
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Calls today" value={data.totals.callsToday} />
            <Stat label="Cost today (estimate)" value={`$${Number(data.totals.spendUsdToday).toFixed(4)}`} />
          </div>
          <Card
            title={data.aiPaused ? "AI is paused" : "AI is on"}
            action={
              <Button variant={data.aiPaused ? "default" : "destructive"} className="min-h-11" disabled={pause.isPending} onClick={() => pause.mutate({ paused: !data.aiPaused })}>
                {data.aiPaused ? "Resume AI" : "Pause AI"}
              </Button>
            }
          >
            <p className={muted}>Pausing stops every AI feature. No credits are used while paused.</p>
          </Card>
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
