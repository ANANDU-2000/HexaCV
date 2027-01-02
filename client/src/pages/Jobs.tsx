/**
 * Job search and one job. Wide screens show the list and the job side by side;
 * narrower ones show one at a time. Filters live in the address so Back returns
 * to the same results.
 */
import Popup from "@/components/Popup";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import JobDetailView from "@/components/jobs/JobDetailView";
import { JobCard, ToggleChip, ago, selectClass } from "@/components/jobs/parts";
import JobTabs from "@/components/jobs/JobTabs";
import { getLoginUrl } from "@/const";
import { track } from "@/lib/analytics";
import { trpc } from "@/lib/trpc";
import { PageHead } from "@/shared/layout/AppPage";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { FindArt } from "@/shared/ui/Illustrations";
import { Skeleton } from "@/shared/ui/skeleton";
import { CITIES, WORK_MODES } from "@shared/jobs";
import { keepPreviousData } from "@tanstack/react-query";
import { ArrowLeft, Search, SlidersHorizontal } from "lucide-react";
import { Fragment, lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useSearch } from "wouter";

const EXPERIENCE = { "0": "Fresher", "": "Early career, up to 2 years", "5": "Up to 5 years", any: "Any experience" };
const POSTED = { 3: "Last 3 days", 7: "Last week", 30: "Last month" };
const MODE_OPTIONS = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };

const FitsMe = lazy(() => import("./Recommended"));
const SavedJobs = lazy(() => import("./SavedJobs"));

/** One place for jobs: what fits the person, everything, and what they kept. */
export default function JobsPage() {
  const { id } = useParams<{ id?: string }>();
  const show = new URLSearchParams(useSearch()).get("show");
  if (!id && show === "fits") return <FitsMe />;
  if (!id && show === "saved") return <SavedJobs />;
  return <Jobs />;
}

function Jobs() {
  const { id } = useParams<{ id?: string }>();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const wide = useMediaQuery("(min-width: 1024px)");
  /** Room for the filters in a column of their own. */
  const roomy = useMediaQuery("(min-width: 1360px)");

  const q = params.get("q") ?? "";
  const gulf = params.get("place") === "gulf";
  const city = gulf ? undefined : CITIES.find(c => c === params.get("city"));
  const workMode = WORK_MODES.find(m => m === params.get("mode"));
  const posted = Number(params.get("days")) || undefined;
  // "" is early career; links from before the experience list used early=0.
  const experience = params.get("exp") ?? (params.get("early") === "0" ? "any" : "");
  const earlyCareer = experience === "" || experience === "0";
  const maxYears = experience === "0" || experience === "5" ? Number(experience) : undefined;
  const statesPay = params.get("pay") === "1";
  const techOnly = params.get("tech") === "1";
  const sort = params.get("sort") === "newest" ? "newest" : "match";
  const page = Number(params.get("page")) || 1;
  /** Filters that differ from the starting view. */
  const changed = [gulf, city, workMode, posted, experience, statesPay, techOnly].filter(Boolean).length;
  /** In words, for when they leave nothing to show. */
  const inTheWay = [
    q && `“${q}”`,
    gulf && "Gulf",
    city,
    workMode && MODE_OPTIONS[workMode],
    posted && POSTED[posted as keyof typeof POSTED],
    experience !== "any" && EXPERIENCE[experience as keyof typeof EXPERIENCE],
    statesPay && "Pay stated",
    techOnly && "Tech roles",
  ].filter(Boolean);
  const suffix = searchString ? `?${searchString}` : "";

  /** Changing a filter goes back to page one; paging keeps the filters. */
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    navigate(query ? `/jobs?${query}` : "/jobs", { replace: true });
  };

  const [text, setText] = useState(q);
  useEffect(() => {
    if (text === q) return;
    const timer = setTimeout(() => set({ q: text }), 350);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (!id) document.title = "Tech jobs in India for early careers | HexaCV";
  }, [id]);

  // Which filters are used, never the words typed.
  useEffect(() => {
    track("job_search", { has_query: !!q, city, work_mode: workMode, early_career: earlyCareer, tech_only: techOnly });
  }, [q, gulf, city, workMode, posted, experience, statesPay, techOnly]);
  useEffect(() => {
    if (id) track("job_view");
  }, [id]);

  const search = trpc.jobs.search.useQuery(
    { q: q || undefined, place: gulf ? "gulf" : undefined, city, workMode, postedWithinDays: posted, earlyCareer, maxYears, statesPay, techOnly, sort, page },
    { placeholderData: keepPreviousData }
  );
  const data = search.data;
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;
  const count = data ? `${data.total.toLocaleString("en-IN")} ${data.total === 1 ? "job" : "jobs"}` : null;

  /** Beside the list, the first result is open until another is chosen. */
  const shownId = id ?? (wide ? data?.items[0]?.job.id : undefined);
  const pane = useRef<HTMLDivElement>(null);
  // On one-column screens, a job opens at its top and Back returns to the same spot in the list.
  const listScroll = useRef(0);
  useLayoutEffect(() => {
    if (wide) pane.current?.scrollTo(0, 0);
    else window.scrollTo(0, id ? 0 : listScroll.current);
  }, [shownId, wide]);

  const choices: Array<{ name: string; value: string; key: string; options: Array<[string, string]>; also?: Record<string, null> }> = [
    { name: "Country", key: "place", value: gulf ? "gulf" : "", options: [["", "India"], ["gulf", "Gulf"]], also: { city: null } },
    ...(gulf ? [] : [{ name: "City", key: "city", value: city ?? "", options: [["", "All cities"], ...CITIES.map(c => [c, c] as [string, string])] as Array<[string, string]> }]),
    { name: "Work mode", key: "mode", value: workMode ?? "", options: [["", "Any work mode"], ...WORK_MODES.map(m => [m, MODE_OPTIONS[m]] as [string, string])] },
    { name: "Posted", key: "days", value: String(posted ?? ""), options: [["", "Any date"], ...Object.entries(POSTED)] },
    // Links from before the experience list used early=0.
    { name: "Experience", key: "exp", value: experience, options: ["0", "", "5", "any"].map(v => [v, EXPERIENCE[v as keyof typeof EXPERIENCE]]), also: { early: null } },
  ];
  /** In a row the first option names each list; in the sheet each has its name above it. */
  const filters = (named: boolean) => (
    <>
      {choices.map(({ name, key, value, options, also }) => {
        const select = (
          <select aria-label={name} className={`${selectClass} ${named ? "w-full" : ""}`} value={value} onChange={e => set({ [key]: e.target.value, ...also })}>
            {options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        );
        return named ? (
          <label key={key} className="flex flex-col gap-1.5 text-sm font-medium">
            {name}
            {select}
          </label>
        ) : (
          <Fragment key={key}>{select}</Fragment>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <ToggleChip pressed={statesPay} onClick={() => set({ pay: statesPay ? null : "1" })}>
          Pay stated
        </ToggleChip>
        <ToggleChip pressed={techOnly} onClick={() => set({ tech: techOnly ? null : "1" })}>
          Tech roles
        </ToggleChip>
      </div>
    </>
  );

  const list = (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {count ?? "Loading jobs…"}
        </p>
        {data?.hasProfile && (
          <select aria-label="Sort" className={selectClass} value={sort} onChange={e => set({ sort: e.target.value === "newest" ? "newest" : null })}>
            <option value="match">Best fit first</option>
            <option value="newest">Newest first</option>
          </select>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {search.isLoading &&
          [0, 1, 2, 3].map(i => (
            <div key={i} className="space-y-2 rounded-2xl border border-border p-4">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        {search.isError && (
          <div className="py-8" role="alert">
            <p className="font-medium">Jobs didn't load.</p>
            <p className="mt-1 text-sm text-muted-foreground">Your search and filters are kept.</p>
            <Button variant="outline" className="mt-4 h-11" onClick={() => search.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {data && !data.items.length && (
          <div className="py-8">
            {data.updatedAt ? (
              <>
                <FindArt className="-ml-2 mb-3" />
                <p className="text-lg font-bold">No jobs match</p>
                {inTheWay.length > 0 && (
                  <>
                    <p className="mt-1 text-sm text-muted-foreground">Now showing only: {inTheWay.join("; ")}.</p>
                    <Button
                      variant="outline"
                      className="mt-4 h-11"
                      onClick={() => {
                        setText("");
                        set({ q: null, place: null, city: null, mode: null, days: null, early: null, exp: "any", pay: null, tech: "0" });
                      }}
                    >
                      Clear filters
                    </Button>
                  </>
                )}
              </>
            ) : (
              <>
                <FindArt className="-ml-2 mb-3" />
                <p className="text-lg font-bold">No listings have been loaded yet</p>
                <p className="mt-1 text-sm text-muted-foreground">You can still add a hiring post you found elsewhere.</p>
              </>
            )}
          </div>
        )}
        {data?.items.map(({ job, match }) => (
          <div key={job.id} onClickCapture={() => (listScroll.current = window.scrollY)}>
            <JobCard job={job} match={match} href={`/jobs/${job.id}${suffix}`} selected={wide && job.id === shownId} prepare={!wide} />
          </div>
        ))}
      </div>

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-between" aria-label="Pages">
          <Button variant="outline" className="h-11" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button variant="outline" className="h-11" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );

  const reset = () => set({ place: null, city: null, mode: null, days: null, early: null, exp: null, pay: null, tech: null });
  /** The filters on a wide screen: always in view, each with its name. */
  const column = (
    <section aria-label="Filters" className="sticky top-4 flex flex-col gap-4 rounded-2xl border border-border p-4">
      <div className="flex min-h-8 items-center justify-between">
        <h2 className="type-title">Filters</h2>
        {changed > 0 && (
          <button type="button" onClick={reset} className="min-h-8 text-sm font-semibold text-primary hover:underline">
            Clear
          </button>
        )}
      </div>
      {filters(true)}
    </section>
  );

  if (!wide && id) {
    return (
      <DashboardLayout>
        <Link href={`/jobs${suffix}`} className="-mt-3 inline-flex h-11 items-center gap-1.5 text-sm text-muted-foreground no-underline hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Find Jobs
        </Link>
        <div className="mt-2">
          <JobDetailView key={id} id={id} heading="h1" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <PageHead
        title="Jobs"
        intro={`Jobs in ${gulf ? "the Gulf" : "India"} from company careers pages${data?.updatedAt ? `, checked ${ago(data.updatedAt)}` : ""}.`}
        actions={
          <Button asChild variant="outline" className="h-11">
            <Link href="/jobs/add">Add a hiring post</Link>
          </Button>
        }
      />
      <JobTabs active="all" />
      {!user && (
        <Popup id="jobs-snapshot" title="Not sure where to start?" body="See which roles and skills come up most in today's listings, field by field." action="See the snapshot" href="/market" />
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <div className={`relative min-w-0 flex-1 md:basis-full ${roomy ? "" : "lg:basis-64"}`}>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Title, company or skill"
            aria-label="Search jobs"
            className="h-11 pl-9"
          />
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" className="h-11 md:hidden">
              <SlidersHorizontal className="size-4" aria-hidden /> Filters{changed ? ` (${changed})` : ""}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-2xl" aria-describedby={undefined}>
            <SheetTitle className="type-title px-4 pb-3 pt-4">Filters</SheetTitle>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">{filters(true)}</div>
            <div className="flex gap-2 border-t border-border p-4">
              <Button
                variant="outline"
                className="h-11"
                disabled={!changed}
                onClick={reset}
              >
                Reset
              </Button>
              <SheetTrigger asChild>
                <Button className="h-11 flex-1">{count ? `Show ${count}` : "Show jobs"}</Button>
              </SheetTrigger>
            </div>
          </SheetContent>
        </Sheet>
        {!roomy && <div className="hidden flex-wrap gap-2 md:flex">{filters(false)}</div>}
      </div>

      {!user && (
        <p className="mt-4 text-sm text-muted-foreground">
          <a href={getLoginUrl("/jobs")} className="font-medium text-primary underline">
            Log in
          </a>{" "}
          to save jobs and see how each one fits your skills.
        </p>
      )}
      {user && data && !data.hasProfile && (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link href="/profile" className="font-medium text-primary underline">
            Add your skills and cities
          </Link>{" "}
          to see how each job fits you.
        </p>
      )}

      {wide && (shownId || search.isLoading) ? (
        <div className="mt-6 grid grid-cols-[20rem_minmax(0,1fr)] items-start gap-6 min-[1360px]:grid-cols-[13rem_21rem_minmax(0,1fr)]">
          {roomy && column}
          {list}
          {/* The one inner scroll area in the app: the job stays in view while the list moves. */}
          <div ref={pane} tabIndex={0} role="region" aria-label="The chosen job" className="sticky top-4 max-h-[calc(100dvh-7.5rem)] overflow-y-auto rounded-2xl border border-border bg-card p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {shownId && <JobDetailView key={shownId} id={shownId} heading="h2" />}
          </div>
        </div>
      ) : (
        <div className={roomy ? "mt-6 grid grid-cols-[13rem_minmax(0,1fr)] items-start gap-6" : "mt-6"}>
          {roomy && column}
          {list}
        </div>
      )}
    </DashboardLayout>
  );
}
