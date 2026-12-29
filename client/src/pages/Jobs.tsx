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
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { Skeleton } from "@/shared/ui/skeleton";
import { CITIES, WORK_MODES } from "@shared/jobs";
import { keepPreviousData } from "@tanstack/react-query";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useSearch } from "wouter";

const MODE_OPTIONS = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };

export default function Jobs() {
  const { id } = useParams<{ id?: string }>();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const wide = useMediaQuery("(min-width: 1024px)");

  const q = params.get("q") ?? "";
  const city = CITIES.find(c => c === params.get("city"));
  const workMode = WORK_MODES.find(m => m === params.get("mode"));
  const posted = Number(params.get("days")) || undefined;
  // "" is early career; links from before the experience list used early=0.
  const experience = params.get("exp") ?? (params.get("early") === "0" ? "any" : "");
  const earlyCareer = experience === "" || experience === "0";
  const maxYears = experience === "0" || experience === "5" ? Number(experience) : undefined;
  const statesPay = params.get("pay") === "1";
  const techOnly = params.get("tech") !== "0";
  const sort = params.get("sort") === "newest" ? "newest" : "match";
  const page = Number(params.get("page")) || 1;
  /** Filters that differ from the starting view. */
  const changed = [city, workMode, posted, experience, statesPay, !techOnly].filter(Boolean).length;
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
  }, [q, city, workMode, posted, experience, statesPay, techOnly]);
  useEffect(() => {
    if (id) track("job_view");
  }, [id]);

  const search = trpc.jobs.search.useQuery(
    { q: q || undefined, city, workMode, postedWithinDays: posted, earlyCareer, maxYears, statesPay, techOnly, sort, page },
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

  const filters = (
    <>
      <select aria-label="City" className={selectClass} value={city ?? ""} onChange={e => set({ city: e.target.value })}>
        <option value="">All cities</option>
        {CITIES.map(c => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select aria-label="Work mode" className={selectClass} value={workMode ?? ""} onChange={e => set({ mode: e.target.value })}>
        <option value="">Any work mode</option>
        {WORK_MODES.map(m => (
          <option key={m} value={m}>
            {MODE_OPTIONS[m]}
          </option>
        ))}
      </select>
      <select aria-label="Posted" className={selectClass} value={posted ?? ""} onChange={e => set({ days: e.target.value })}>
        <option value="">Any date</option>
        <option value="3">Last 3 days</option>
        <option value="7">Last week</option>
        <option value="30">Last month</option>
      </select>
      <select aria-label="Experience" className={selectClass} value={experience} onChange={e => set({ exp: e.target.value, early: null })}>
        <option value="0">Fresher</option>
        <option value="">Early career, up to 2 years</option>
        <option value="5">Up to 5 years</option>
        <option value="any">Any experience</option>
      </select>
      <ToggleChip pressed={statesPay} onClick={() => set({ pay: statesPay ? null : "1" })}>
        Pay stated
      </ToggleChip>
      <ToggleChip pressed={techOnly} onClick={() => set({ tech: techOnly ? "0" : null })}>
        Tech roles
      </ToggleChip>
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
        {search.isLoading && [0, 1, 2].map(i => <Skeleton key={i} className="h-36 rounded-xl" />)}
        {search.isError && (
          <div className="rounded-xl border border-border p-6 text-center">
            <p className="text-sm">Jobs didn't load.</p>
            <Button variant="outline" className="mt-3 h-11" onClick={() => search.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {data && !data.items.length && (
          <div className="rounded-xl border border-border p-6 text-center">
            <p className="font-display text-lg">No jobs match these filters</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.updatedAt ? "Try another city or experience level." : "No listings have been loaded yet."}
            </p>
          </div>
        )}
        {data?.items.map(({ job, match }) => (
          <div key={job.id} onClickCapture={() => (listScroll.current = window.scrollY)}>
            <JobCard job={job} match={match} href={`/jobs/${job.id}${suffix}`} selected={wide && job.id === shownId} />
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

  if (!wide && id) {
    return (
      <DashboardLayout>
        <div className="max-w-3xl pb-4">
          <Link href={`/jobs${suffix}`} className="inline-flex h-11 items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> All jobs
          </Link>
          <JobDetailView key={id} id={id} heading="h1" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className={cn("pb-4", wide ? "max-w-6xl" : "max-w-3xl")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-3xl">Find Jobs</h1>
          <Button asChild variant="outline" className="h-11">
            <Link href="/jobs/add">Add a hiring post</Link>
          </Button>
        </div>
        <JobTabs active="all" />
        {!user && (
          <Popup id="jobs-snapshot" title="Not sure where to start?" body="See which roles and skills come up most in today's listings, field by field." action="See the snapshot" href="/market" />
        )}
        <p className="mt-1 text-sm text-muted-foreground">
          Jobs in India from company careers pages{data?.updatedAt ? `, checked ${ago(data.updatedAt)}` : ""}.         </p>

        <div className="mt-4 flex gap-2">
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Title, company or skill"
            aria-label="Search jobs"
            className="h-12"
          />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="h-12 md:hidden">
                <SlidersHorizontal className="h-4 w-4" /> Filters{changed ? ` (${changed})` : ""}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl p-4">
              <SheetTitle className="font-display text-lg">Filters</SheetTitle>
              <div className="flex flex-col gap-3">{filters}</div>
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="h-12"
                  disabled={!changed}
                  onClick={() => set({ city: null, mode: null, days: null, early: null, exp: null, pay: null, tech: null })}
                >
                  Reset
                </Button>
                <SheetTrigger asChild>
                  <Button variant="accent" className="h-12 flex-1">
                    {count ? `Show ${count}` : "Show jobs"}
                  </Button>
                </SheetTrigger>
              </div>
            </SheetContent>
          </Sheet>
        </div>
        <div className="mt-3 hidden flex-wrap gap-2 md:flex">{filters}</div>

        {!user && (
          <p className="mt-4 rounded-lg border border-border bg-muted p-3 text-sm">
            <a href={getLoginUrl("/jobs")} className="font-medium text-primary underline">
              Log in
            </a>{" "}
            to save jobs and see how each one fits your skills.
          </p>
        )}
        {user && data && !data.hasProfile && (
          <p className="mt-4 rounded-lg border border-border bg-muted p-3 text-sm">
            <Link href="/profile" className="font-medium text-primary underline">
              Add your skills and cities
            </Link>{" "}
            to see how each job fits you.
          </p>
        )}

        {wide ? (
          <div className="mt-4 grid grid-cols-[20rem_minmax(0,1fr)] items-start gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
            {list}
            {/* The one inner scroll area in the app: the job stays in view while the list moves. */}
            <div ref={pane} className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-border bg-card p-5">
              {shownId ? (
                <JobDetailView key={shownId} id={shownId} heading="h2" />
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">Choose a job to read it here.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4">{list}</div>
        )}
      </div>
    </DashboardLayout>
  );
}
