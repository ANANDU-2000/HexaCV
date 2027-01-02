import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Bars, Chart } from "./charts/Chart";
import { COLORS, featureName } from "./features";
import { useRange } from "./ui/address";
import { Facts, Metric, MetricGrid, Panel } from "./ui/cards";
import { Choice, RangePicker } from "./ui/filters";
import { count, plural } from "./ui/format";
import { Empty, Loaded } from "./ui/states";

const NAMES: Record<string, string> = {
  resumes: "CVs added",
  savedJobs: "Jobs saved",
  applications: "Applications started",
  drafted: "Applications drafted",
  applied: "Marked applied",
  chats: "Assistant chats",
  interviews: "Interview sets",
  roadmaps: "Learning roadmaps",
};
const nameOf = (key: string) => NAMES[key] ?? key;

export default function Product() {
  const { range } = useRange();
  return (
    <>
      <RangePicker />
      {"from" in range && <Use from={range.from} to={range.to} days={range.days} />}
      <NotTracked />
    </>
  );
}

function Use({ from, to, days }: { from: string; to: string; days: number }) {
  const query = trpc.admin.product.useQuery({ from, to });
  const [chosen, setChosen] = useState("resumes");
  const period = days === 1 ? "day" : `${days} days`;
  const data = query.data;
  const shown = data?.measures.find(m => m.key === chosen);
  // The server reads at most 31 days of AI calls at a time.
  const aiDays = Math.min(days, 28);
  const ai = trpc.admin.featureUsage.useQuery({ days: aiDays });
  return (
    <>
      <Loaded query={query} loading="metrics">
        {data && (
          <>
            <MetricGrid>
              {data.measures.map(m => (
                <Metric key={m.key} label={nameOf(m.key)} value={count(m.total)} note={m.total ? `By ${plural(m.people, "person", "people")}` : undefined} earlier={{ current: m.total, previous: m.previous, period, good: "up", format: count }} />
              ))}
            </MetricGrid>
            {shown && (
              <Panel title="Each day" action={<Choice label="What to show" value={chosen} options={data.measures.map(m => ({ value: m.key, label: nameOf(m.key) }))} onChange={setChosen} />}>
                <Chart label={`${nameOf(shown.key)} each day`} height={260} whole format={count} days={data.days} series={[{ key: shown.key, label: nameOf(shown.key), color: COLORS[0], values: shown.days }]} />
              </Panel>
            )}
          </>
        )}
      </Loaded>
      <Panel title="AI calls by feature" about={`The latest ${aiDays === 1 ? "UTC day" : `${aiDays} UTC days`}. One action can make several calls.`}>
        <Loaded query={ai}>
          {ai.data?.features.length ? (
            <Bars label="AI calls by feature" format={count} rows={ai.data.features.map(f => ({ name: featureName(f.stage), value: f.calls, note: `${plural(f.users, "person", "people")}${f.failed ? `, ${count(f.failed)} failed` : ""}` }))} />
          ) : (
            <Empty title="No AI calls in this period" />
          )}
        </Loaded>
      </Panel>
    </>
  );
}

function NotTracked() {
  const now = new Date();
  const query = trpc.jobSources.list.useQuery(undefined, { staleTime: 60_000 });
  return (
    <Panel title="Not tracked" about="These have no saved record, so no number is shown.">
      <Facts
        rows={[
          ["Job searches", <>Not tracked. {query.data && `The app made ${plural(query.data.searchRequestsThisMonth, "request")} to the job search provider in ${now.toLocaleString("en-IN", { month: "long", timeZone: "UTC" })}.`}</>],
          ["Cover letters", "Not saved as records. Their AI calls are in the chart above."],
        ]}
      />
    </Panel>
  );
}
