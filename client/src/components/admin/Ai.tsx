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
