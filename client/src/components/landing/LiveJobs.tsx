/** What is open today, counted from the listings HexaCV holds. Every number opens the jobs behind it. */
import { useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { FIELD_LABEL, type FieldSnapshot } from "@shared/snapshot";
import { ToggleChip } from "@/components/jobs/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { block, lead, textLink } from "./styles";
import { useSeen } from "./useSeen";

type Bar = { name: string; count: number; href: string };

const cityBars = (all: FieldSnapshot): Bar[] => [
  ...all.cities.map(city => ({ ...city, href: `/jobs?exp=any&city=${encodeURIComponent(city.name)}` })),
  ...(all.remote > 0 ? [{ name: "Remote", count: all.remote, href: "/jobs?exp=any&mode=remote" }] : []),
];

const fresherBars = (fields: FieldSnapshot[]): Bar[] =>
  fields
    .filter(field => field.key !== "all" && field.freshers > 0)
    .sort((a, b) => b.freshers - a.freshers)
    .slice(0, 6)
    .map(field => ({ name: FIELD_LABEL[field.key], count: field.freshers, href: `/market?field=${field.key}` }));

const n = (value: number) => value.toLocaleString("en-IN");

export default function LiveJobs() {
  const snapshot = trpc.jobs.snapshot.useQuery(undefined, { staleTime: 10 * 60_000 });
  const [view, setView] = useState<"cities" | "freshers">("cities");
  const { ref, seen } = useSeen<HTMLDivElement>();

  const fields = snapshot.data?.fields ?? [];
  const all = fields.find(field => field.key === "all");
  const bars = !all ? [] : view === "cities" ? cityBars(all) : fresherBars(fields);
  const most = Math.max(...bars.map(bar => bar.count), 1);
  const facts = all && [
    { value: all.total, text: "open jobs" },
    { value: all.newThisWeek, text: "new in 7 days" },
    { value: all.freshers, text: "ask for a year or less" },
  ];

  return (
    <section aria-labelledby="live-title" className="bg-highlight-wash">
      <div className={`${block} grid items-center gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]`}>
        <div>
          <h2 id="live-title" className="loud-2">Jobs across India, <b>for freshers too.</b></h2>
          <p className={lead}>Counted from the listings open on HexaCV right now.</p>
          <dl className="mt-6 grid grid-cols-3 gap-x-4 sm:flex sm:gap-x-10">
            {facts
              ? facts.map(fact => (
                  <div key={fact.text} className="flex flex-col-reverse justify-end">
                    <dt className="mt-1 text-sm leading-snug text-muted-foreground md:text-base">{fact.text}</dt>
                    <dd className="m-0 loud text-4xl font-extrabold leading-none tabular-nums md:text-[3.25rem]">{n(fact.value)}</dd>
                  </div>
                ))
              : snapshot.isPending && [0, 1, 2].map(i => <Skeleton key={i} className="h-16" />)}
          </dl>
          <Link href="/jobs" className={`mt-5 ${textLink}`}>Browse all jobs <ArrowRight className="size-4" aria-hidden /></Link>
        </div>

        <div ref={ref} className="min-h-60 sm:min-h-[21rem]">
          {snapshot.isPending && (
            <div role="status" className="grid gap-3">
              <span className="sr-only">Counting jobs</span>
              {[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-11" />)}
            </div>
          )}
          {snapshot.isError && (
            <div role="alert">
              <p>Today's counts didn't load.</p>
              <Button variant="outline" className="mt-3 h-11" onClick={() => snapshot.refetch()}>Try again</Button>
            </div>
          )}
          {all && (
            <>
              <div role="group" aria-label="Show jobs by" className="flex flex-wrap gap-2">
                <ToggleChip pressed={view === "cities"} onClick={() => setView("cities")}>By city</ToggleChip>
                <ToggleChip pressed={view === "freshers"} onClick={() => setView("freshers")}>Fresher jobs by field</ToggleChip>
              </div>
              <ul key={view} className="m-0 mt-4 list-none p-0">
                {bars.map((bar, i) => (
                  <li key={bar.name} className="max-sm:nth-[n+5]:hidden">
                    <Link
                      href={bar.href}
                      className="group grid min-h-11 grid-cols-[9.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-lg text-foreground no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[10rem_minmax(0,1fr)_3.5rem]"
                    >
                      <span className="truncate font-medium group-hover:underline">{bar.name}</span>
                      <span aria-hidden>
                        {seen && (
                          <span
                            className="hx-grow block h-4 rounded-r bg-primary group-hover:bg-[color:var(--primary-hover)]"
                            style={{ width: `${Math.max((bar.count / most) * 100, 1.5)}%`, "--delay": `${i * 60}ms` } as CSSProperties}
                          />
                        )}
                      </span>
                      <span className="text-right font-semibold tabular-nums">
                        {n(bar.count)}
                        <span className="sr-only"> jobs</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
