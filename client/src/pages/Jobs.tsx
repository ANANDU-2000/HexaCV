/** Job search. Filters live in the address so Back returns to the same results. */
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { JobCard, ToggleChip, ago, selectClass } from "@/components/jobs/parts";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { CITIES, WORK_MODES } from "@shared/jobs";
import { keepPreviousData } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";

const MODE_OPTIONS = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };

export default function Jobs() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());

  const q = params.get("q") ?? "";
  const city = CITIES.find(c => c === params.get("city"));
  const workMode = WORK_MODES.find(m => m === params.get("mode"));
  const posted = Number(params.get("days")) || undefined;
  const earlyCareer = params.get("early") !== "0";
  const techOnly = params.get("tech") !== "0";
  const sort = params.get("sort") === "newest" ? "newest" : "match";
  const page = Number(params.get("page")) || 1;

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
    document.title = "Tech jobs in India for early careers | HexaCV";
  }, []);

  const search = trpc.jobs.search.useQuery(
    {
      q: q || undefined,
      city,
      workMode,
      postedWithinDays: posted,
      earlyCareer,
      techOnly,
      sort,
      page,
    },
    { placeholderData: keepPreviousData }
  );
  const data = search.data;
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-3xl">Jobs in India</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          From company careers pages{data?.updatedAt ? `, checked ${ago(data.updatedAt)}` : ""}. You apply on the employer's site.
        </p>

        <div className="mt-5 space-y-3">
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Title, company or skill"
            aria-label="Search jobs"
            className="h-12"
          />
          <div className="flex flex-wrap gap-2">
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
            <ToggleChip pressed={earlyCareer} onClick={() => set({ early: earlyCareer ? "0" : null })}>
              Early career
            </ToggleChip>
            <ToggleChip pressed={techOnly} onClick={() => set({ tech: techOnly ? "0" : null })}>
              Tech roles
            </ToggleChip>
          </div>
        </div>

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

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {data ? `${data.total.toLocaleString("en-IN")} ${data.total === 1 ? "job" : "jobs"}` : "Loading jobs…"}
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
                {data.updatedAt ? "Try another city, or turn off Early career." : "No listings have been loaded yet."}
              </p>
            </div>
          )}
          {data?.items.map(({ job, match }) => <JobCard key={job.id} job={job} match={match} />)}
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
    </DashboardLayout>
  );
}
