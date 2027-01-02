import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { shiftDay } from "@shared/adminMetrics";
import { Bars, Chart } from "./charts/Chart";
import { COLORS, featureName } from "./features";
import { tabLink } from "./tabs";
import { useAddress } from "./ui/address";
import { Ask } from "./ui/Ask";
import { Meter, Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { DataTable } from "./ui/DataTable";
import { Choice, Segments } from "./ui/filters";
import { count, plural, usd, usdAxis } from "./ui/format";
import { Empty, Loaded } from "./ui/states";
import { Status } from "./ui/Status";
import { useHealth } from "./ui/useHealth";
import { useSaved } from "./ui/useSaved";
import { Views } from "./ui/Views";

/** What we count a dollar as, and the most one application should cost. */
const RUPEES = 90;
const GOAL = 0.5;

export default function Ai() {
  return (
    <Views
      label="AI"
      views={[
        { id: "use", label: "Use and cost", body: () => <><Today /><Period /></> },
        { id: "models", label: "Models and routes", body: Models },
      ]}
    />
  );
}

const useUsage = () => trpc.admin.usage.useQuery(undefined, { refetchInterval: 30_000 });

function Today() {
  const utils = trpc.useUtils();
  const query = useUsage();
  const config = trpc.admin.configList.useQuery(undefined, { staleTime: 60_000 });
  const health = useHealth();
  const pause = trpc.admin.setAiPaused.useMutation({
    onError: error => toast.error(error.message),
    onSuccess: (result, asked) => {
      // The setting of the same name pauses AI too, and this button can't change it.
      if (result.aiPaused && !asked.paused) toast.error("Still paused: the AI_PAUSED setting is on. Turn it off in Settings.");
      else toast.success(result.aiPaused ? "AI is paused." : "AI is on.");
      void utils.admin.invalidate();
    },
  });
  const data = query.data;
  const ceiling = Number(config.data?.entries.find(entry => entry.keyName === "AI_DAILY_SPEND_CEILING_USD")?.value) || 0;
  const provider = (health.data ?? []).filter(check => check.name === "AI provider" || check.name === "AI credit");
  return (
    <Loaded query={query}>
      {data && (
        <Panel
          title="Today"
          about="Counted from midnight UTC, and read again every 30 seconds."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Status of={data.aiPaused ? "off" : "ok"}>{data.aiPaused ? "AI is paused" : "AI is on"}</Status>
              <Ask
                title={data.aiPaused ? "Turn AI back on?" : "Pause all AI?"}
                text={data.aiPaused ? "Every AI feature works again straight away." : "Every AI feature stops for everyone straight away: the assistant, CV reading, drafts and interviews. Nothing is spent while it's paused."}
                action={data.aiPaused ? "Resume AI" : "Pause AI"}
                reason="optional"
                destructive={!data.aiPaused}
                pending={pause.isPending}
                onConfirm={reason => pause.mutate({ paused: !data.aiPaused, reason: reason || undefined })}
              >
                <Button size="sm" variant={data.aiPaused ? "default" : "outline"} disabled={pause.isPending}>{data.aiPaused ? "Resume AI" : "Pause AI"}</Button>
              </Ask>
            </div>
          }
        >
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            <div className="space-y-4">
              {ceiling > 0 ? (
                <Meter label="Daily limit" used={Number(data.totals.spendUsdToday)} limit={ceiling} text={`${usd(Number(data.totals.spendUsdToday))} of ${usd(ceiling)}`} />
              ) : (
                <p className="text-sm"><span className="font-medium">{usd(Number(data.totals.spendUsdToday))}</span> spent (estimate)</p>
              )}
              <p className={muted}>{plural(data.totals.callsToday, "call")} today. <Link href={tabLink("config", { category: "AI & LLM" })} className="font-medium text-primary underline-offset-4 hover:underline">Change limits and keys</Link></p>
            </div>
            <ul className="space-y-3">
              {provider.map(check => (
                <li key={check.name} className="flex items-start justify-between gap-3 text-[13px]">
                  <span className="min-w-0"><span className="block font-medium text-foreground">{check.name}</span><span className="text-muted-foreground [overflow-wrap:anywhere]">{check.detail}</span></span>
                  <Status of={check.state} />
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      )}
    </Loaded>
  );
}

const PERIODS = [{ value: "1", label: "Today" }, { value: "7", label: "7 days" }, { value: "28", label: "28 days" }] as const;

function Period() {
  const { get, set } = useAddress();
  const chosen = PERIODS.find(p => p.value === get("days"))?.value ?? "7";
  const days = Number(chosen);
  const query = trpc.admin.featureUsage.useQuery({ days });
  const data = query.data;
  return (
    <>
      <Segments label="Period" value={chosen} options={PERIODS} onChange={value => set({ days: value })} />
      <Loaded query={query} loading="metrics">
        {data && (() => {
          const calls = data.features.reduce((sum, f) => sum + f.calls, 0);
          const failed = data.features.reduce((sum, f) => sum + f.failed, 0);
          const cost = data.features.reduce((sum, f) => sum + f.costUsd, 0);
          const per = data.applications;
          const rupees = (per.averageUsd ?? 0) * RUPEES;
          // Days nothing ran still belong on the chart.
          const today = new Date().toISOString().slice(0, 10);
          const dates = Array.from({ length: days }, (_, i) => shiftDay(today, i + 1 - days));
          const byDay = new Map(data.daily.map(day => [day.date, day]));
          const top = data.models.slice(0, 4);
          const rest = data.models.slice(4);
          const costOf = (date: string, models: { model: string }[]) => models.reduce((sum, m) => sum + (byDay.get(date)?.byModel[m.model] ?? 0), 0);
          const makers = new Map<string, { value: number; calls: number }>();
          for (const m of data.models) {
            const maker = m.model.includes("/") ? m.model.split("/")[0]! : m.model;
            const total = makers.get(maker) ?? { value: 0, calls: 0 };
            makers.set(maker, { value: total.value + m.costUsd, calls: total.calls + m.calls });
          }
          return (
            <>
              {data.unrecorded && (
                <p role="alert" className={`text-sm ${muted}`}>
                  Tracking is incomplete: some calls in this period weren't recorded (latest {data.unrecorded.lastAt.slice(0, 10)}). Totals may be low.
                </p>
              )}
              <MetricGrid>
                <Metric label="AI spend (estimate)" value={usd(cost)} note={`About ₹${(cost * RUPEES).toFixed(2)}, at ₹${RUPEES} a dollar`} />
                <Metric label="Calls" value={count(calls)} note={calls ? `${usd(cost / calls)} each on average` : undefined} />
                <Metric label="Failed calls" value={count(failed)} note={calls ? `${Math.round((failed / calls) * 1000) / 10}% of calls` : undefined} />
                <Metric
                  label="Cost per application"
                  value={per.count ? `₹${rupees.toFixed(2)}` : "—"}
                  hint="All the AI calls linked to one application."
                  note={per.count ? `${rupees <= GOAL ? "Within" : "Over"} the goal of ₹${GOAL.toFixed(2)}` : "No applications were written"}
                />
              </MetricGrid>
              {calls === 0 ? (
                <Panel><Empty title="No AI calls in this period">Pick a longer period.</Empty></Panel>
              ) : (
                <>
                  <Panel title="Spend each day by model" about="Estimated. Each day is a UTC day.">
                    <Chart kind="bars" height={260} label="Estimated AI cost each day by model" days={dates} format={usd} axis={usdAxis} empty="These calls cost nothing."
                      series={[
                        ...top.map((m, i) => ({ key: m.model, label: m.model, color: COLORS[i]!, values: dates.map(date => costOf(date, [m])) })),
                        ...(rest.length ? [{ key: "other", label: plural(rest.length, "other model"), color: "var(--muted-foreground)", values: dates.map(date => costOf(date, rest)) }] : []),
                      ]} />
                  </Panel>
                  <div className="grid gap-4 lg:grid-cols-2 min-[2400px]:grid-cols-4">
                    <Panel flush title="By feature">
                      <DataTable
                        small
                        caption="AI use by feature"
                        id={f => f.stage}
                        rows={data.features}
                        columns={[
                          { head: "Feature", cell: f => <span className="font-medium">{featureName(f.stage)}</span> },
                          { head: "Calls", number: true, cell: f => count(f.calls) },
                          { head: "Failed", number: true, cell: f => count(f.failed) },
                          { head: "People", wideOnly: true, number: true, cell: f => count(f.users) },
                          { head: "Cost", number: true, cell: f => usd(f.costUsd) },
                        ]}
                      />
                    </Panel>
                    <Panel flush title="By model">
                      <DataTable
                        small
                        caption="AI use by model"
                        id={m => m.model}
                        rows={data.models}
                        columns={[
                          { head: "Model", cell: m => <span className="font-medium">{m.model}</span> },
                          { head: "Calls", number: true, cell: m => count(m.calls) },
                          { head: "Failed", number: true, cell: m => count(m.failed) },
                          { head: "Cost", number: true, cell: m => usd(m.costUsd) },
                        ]}
                      />
                    </Panel>
                    <Panel title="Spend by model maker" about="All models run through OpenRouter. The maker is read from the model's name.">
                      <Bars label="Spend by model maker" format={usd} rows={Array.from(makers, ([name, total]) => ({ name, value: total.value, note: plural(total.calls, "call") })).sort((a, b) => b.value - a.value)} />
                    </Panel>
                    <Panel title="Applications">
                      {per.count ? (
                        <div className="space-y-3 text-sm">
                          <Meter label="Average cost against the goal" used={rupees} limit={GOAL} text={`₹${rupees.toFixed(2)} of ₹${GOAL.toFixed(2)}`} />
                          <p className={muted}>
                            {plural(per.count, "application")}, {per.averageCalls?.toFixed(1) ?? "?"} calls each on average. The most expensive cost ₹{(per.highestUsd * RUPEES).toFixed(2)}. Together they cost {usd(per.costUsd)}.
                          </p>
                        </div>
                      ) : (
                        <p className={muted}>No applications were written in this period.</p>
                      )}
                      {per.unlinkedCalls > 0 && <p className={`mt-3 ${muted}`}>{plural(per.unlinkedCalls, "earlier writing call")} not linked to an application, so not in the average.</p>}
                      <p className={`mt-3 ${muted}`}>
                        Also started: {plural(data.created.chats, "chat")}, {plural(data.created.interviews, "interview set")}, {plural(data.created.roadmaps, "roadmap")}.
                      </p>
                    </Panel>
                  </div>
                </>
              )}
            </>
          );
        })()}
      </Loaded>
    </>
  );
}

type Route = { id: string; stage: string; tier: string; provider: string; model: string; rpmLimit: number; rpdLimit: number; priority: number };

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

function Models() {
  const query = useUsage();
  const data = query.data;
  return (
    <Loaded query={query}>
      {data && (
        <>
          <ModelPicker routes={data.routes} />
          <Panel flush title="Models used today" about="A model is stopped for a while after repeated errors, and the next route is used.">
            {data.models.length ? (
              <DataTable
                caption="Models used today"
                id={m => m.model}
                rows={data.models}
                columns={[
                  { head: "Model", cell: m => <span className="font-medium">{m.model}</span> },
                  { head: "State", cell: m => <Status of={m.circuitOpen ? "fail" : "ok"}>{m.circuitOpen ? "Stopped after errors" : "Working"}</Status> },
                  { head: "Calls today", cell: m => <div className="@2xl:w-36 @4xl:w-44"><Meter label={`${count(m.rpd)} calls`} used={m.rpd} limit={m.rpdLimit} text={`of ${count(m.rpdLimit)}`} /></div> },
                  { head: "Cost today", number: true, cell: m => usd(Number(m.spendUsdToday)) },
                ]}
              />
            ) : (
              <Empty title="No model used today" />
            )}
          </Panel>
          <Panel flush title="Model routes" about="Which model each kind of work uses, and its limits. The lowest priority number is tried first.">
            <DataTable
              caption="Model routes"
              id={route => route.id}
              rows={data.routes as Route[]}
              columns={[
                { head: "Model", cell: route => <><span className="block font-medium">{route.model}</span><span className="block text-[13px] text-muted-foreground">{route.provider}</span></> },
                { head: "Work", cell: route => featureName(route.stage) },
                { head: "Plan tier", cell: route => route.tier },
                { head: "Priority", number: true, cell: route => route.priority },
                { head: "A minute", number: true, cell: route => count(route.rpmLimit) },
                { head: "A day", number: true, cell: route => count(route.rpdLimit) },
                { head: "Actions", hideHead: true, cell: route => <EditRoute key={JSON.stringify(route)} route={route} /> },
              ]}
            />
          </Panel>
        </>
      )}
    </Loaded>
  );
}

function ModelPicker({ routes }: { routes: Route[] }) {
  const utils = trpc.useUtils();
  const [asked, setAsked] = useState<{ job: (typeof JOBS)[number]; model: string } | null>(null);
  const save = trpc.admin.setModelRoute.useMutation({ onError: error => toast.error(error.message) });
  const choose = async (stages: string[], model: string) => {
    try {
      for (const { id, stage, tier, provider, rpmLimit, rpdLimit, priority } of routes.filter(r => stages.includes(r.stage))) {
        await save.mutateAsync({ id, stage, tier, provider, model, rpmLimit, rpdLimit, priority });
      }
      toast.success("Model saved.");
    } catch {
      // The reason is already on screen. Some routes may have changed, so read them again.
    }
    void utils.admin.invalidate();
  };
  const nameOf = (model: string) => MODELS.find(m => m.id === model)?.label ?? model;
  return (
    <Panel title="AI model" about="Models run through OpenRouter. Any other model can be set on a route below.">
      <div className="grid gap-4 sm:grid-cols-2">
        {JOBS.map(job => {
          const current = routes.find(r => r.stage === job.stages[0])?.model ?? "";
          return (
            <Choice
              key={job.label}
              showLabel
              label={job.label}
              value={current}
              disabled={save.isPending}
              options={[...(MODELS.some(m => m.id === current) ? [] : [{ value: current, label: current || "Not set" }]), ...MODELS.map(m => ({ value: m.id, label: m.label }))]}
              onChange={model => setAsked({ job, model })}
            />
          );
        })}
      </div>
      {asked && (
        <Ask
          open
          onOpenChange={next => !next && setAsked(null)}
          reason="none"
          title="Change the model?"
          text={<>{asked.job.label} will use <strong className="text-foreground">{nameOf(asked.model)}</strong> from the next call, for everyone.</>}
          action="Change model"
          onConfirm={() => void choose(asked.job.stages, asked.model)}
        />
      )}
    </Panel>
  );
}

function EditRoute({ route }: { route: Route }) {
  const saved = useSaved();
  const [draft, setDraft] = useState(route);
  const save = trpc.admin.setModelRoute.useMutation(saved("Model route saved."));
  const number = (key: "priority" | "rpmLimit" | "rpdLimit", label: string) => (
    <label className="text-[13px] font-medium text-foreground">
      {label}
      <Input type="number" required min={0} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: Number(e.target.value) })} className="mt-1.5" />
    </label>
  );
  return (
    <Ask
      reason="none"
      title={`Edit the ${featureName(route.stage)} route`}
      text="It's used from the next call, for everyone."
      action="Save route"
      pending={save.isPending || !draft.model.trim()}
      onOpenChange={open => open && setDraft(route)}
      onConfirm={() => {
        const { id, stage, tier, provider, model, rpmLimit, rpdLimit, priority } = draft;
        save.mutate({ id, stage, tier, provider, model, rpmLimit, rpdLimit, priority });
      }}
      fields={
        <div className="grid gap-3">
          <label className="text-[13px] font-medium text-foreground">
            Model ID
            <Input required value={draft.model} onChange={e => setDraft({ ...draft, model: e.target.value })} className="mt-1.5" />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            {number("priority", "Priority")}
            {number("rpmLimit", "A minute")}
            {number("rpdLimit", "A day")}
          </div>
        </div>
      }
    >
      <Button variant="ghost" size="sm" aria-label={`Edit the ${featureName(route.stage)} route, ${route.tier}`}>Edit</Button>
    </Ask>
  );
}
