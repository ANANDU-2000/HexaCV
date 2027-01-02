/** Google Analytics, Search Console and checks on the pages search engines read. */
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { analyticsAvailable } from "@/lib/analytics";
import { HOME_META, SEO_PAGES } from "@/lib/marketing";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Bars } from "./charts/Chart";
import { tabLink } from "./tabs";
import { useAddress } from "./ui/address";
import { Metric, MetricGrid, muted, Panel } from "./ui/cards";
import { DataTable } from "./ui/DataTable";
import { Segments } from "./ui/filters";
import { count } from "./ui/format";
import { Empty, Failed, Loaded } from "./ui/states";
import { Status } from "./ui/Status";

const PAGES = [{ path: "/", ...HOME_META }, ...SEO_PAGES];
const RANGES = [7, 28, 90] as const;
type Days = (typeof RANGES)[number];

const fmtDuration = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

async function check() {
  const sitemap = await fetch("/sitemap.xml").then(r => r.text());
  const robots = await fetch("/robots.txt").then(r => r.text());
  const pages = await Promise.all(
    PAGES.map(async page => {
      const response = await fetch(page.path);
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const meta = (name: string) => doc.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ?? "";
      const problems: string[] = [];
      if (!response.ok) problems.push(`answers ${response.status}`);
      if (doc.title !== page.title) problems.push("served title differs");
      if (page.title.length > 60) problems.push(`title is ${page.title.length} characters`);
      if (page.description.length > 160) problems.push(`description is ${page.description.length} characters`);
      if (meta("description") !== page.description) problems.push("served description differs");
      if (!doc.querySelector('link[rel="canonical"]')) problems.push("no canonical link");
      if (doc.querySelectorAll("h1").length !== 1) problems.push(`${doc.querySelectorAll("h1").length} headings of level 1`);
      if (meta("robots").includes("noindex")) problems.push("marked noindex");
      if (!sitemap.includes(`${page.path === "/" ? ".online/" : page.path}</loc>`)) problems.push("not in the sitemap");
      return { path: page.path, title: page.title, problems };
    })
  );
  return {
    pages,
    urls: sitemap.split("<loc>").length - 1,
    robots: robots.startsWith("User-agent"),
  };
}

const link = "font-medium text-primary underline-offset-4 hover:underline";
const Connect = ({ name }: { name: string }) => (
  <Empty title={`${name} isn't connected`} action={<Button asChild variant="outline" size="sm"><Link href={tabLink("config", { category: "Analytics & SEO" })}>Open Settings</Link></Button>}>
    Add the property and the reporting service account, and its numbers appear here.
  </Empty>
);

export default function Seo() {
  const { get, set } = useAddress();
  const days: Days = RANGES.find(value => String(value) === get("days")) ?? 28;
  const pages = useQuery({ queryKey: ["admin-seo"], queryFn: check, retry: false });
  const report = trpc.admin.googleReporting.useQuery({ days });
  const r = report.data;
  const ga = r?.ga4;
  const gsc = r?.gsc;
  const retry = { onRetry: () => void report.refetch(), busy: report.isFetching };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segments label="Dates" value={String(days)} options={RANGES.map(value => ({ value: String(value), label: `${value} days` }))} onChange={value => set({ days: value })} />
        <div className="flex flex-wrap items-center gap-4 text-[13px]">
          <a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 ${link}`}>Google Analytics <ExternalLink className="size-3" aria-hidden /></a>
          <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 ${link}`}>Search Console <ExternalLink className="size-3" aria-hidden /></a>
          <Button variant="outline" size="sm" disabled={report.isFetching} onClick={() => void report.refetch()}>
            <RefreshCw className={report.isFetching ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden /> Refresh
          </Button>
        </div>
      </div>

      <Panel title="Visitors" about={`Google Analytics, last ${days} days. Only people who accepted cookies are counted.`}>
        <Loaded query={report} loading="metrics">
          {ga?.ok ? (
            <MetricGrid>
              <Metric label="Visitors" value={count(ga.summary.activeUsers)} />
              <Metric label="New visitors" value={count(ga.summary.newUsers)} />
              <Metric label="Sessions" value={count(ga.summary.sessions)} note={`${fmtDuration(ga.summary.avgSessionSeconds)} on average`} />
              <Metric label="Page views" value={count(ga.summary.pageViews)} />
            </MetricGrid>
          ) : ga ? <Failed message={ga.reason} {...retry} /> : <Connect name="Google Analytics" />}
        </Loaded>
      </Panel>
      {ga?.ok && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Top pages">{ga.topPages.length ? <Bars label="Top pages by views" format={count} rows={ga.topPages.map(p => ({ name: p.path, value: p.views, note: `${count(p.users)} visitors` }))} /> : <Empty title="No page views in these dates" />}</Panel>
          <div className="space-y-4">
            <Panel title="Where sessions come from">{ga.channels.length ? <Bars label="Sessions by channel" format={count} rows={ga.channels.map(c => ({ name: c.channel, value: c.sessions, note: `${count(c.users)} visitors` }))} /> : <Empty title="No channels yet" />}</Panel>
            <Panel title="Top countries">{ga.countries.length ? <Bars label="Visitors by country" format={count} rows={ga.countries.map(c => ({ name: c.country, value: c.users }))} /> : <Empty title="No countries yet" />}</Panel>
          </div>
        </div>
      )}

      <Panel title="Google Search" about={`Search Console, last ${days} days. Google is about two days behind.`}>
        <Loaded query={report} loading="metrics">
          {gsc?.ok ? (
            <MetricGrid>
              <Metric label="Clicks" value={count(gsc.summary.clicks)} />
              <Metric label="Times shown" value={count(gsc.summary.impressions)} />
              <Metric label="Clicks when shown" value={`${gsc.summary.ctr}%`} />
              <Metric label="Average position" value={gsc.summary.position || "—"} hint="1 is the top of the results." />
            </MetricGrid>
          ) : gsc ? <Failed message={gsc.reason} {...retry} /> : <Connect name="Search Console" />}
        </Loaded>
      </Panel>
      {gsc?.ok && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel flush title="Top searches">
            {gsc.topQueries.length ? (
              <DataTable caption="Top searches" id={q => q.query} rows={gsc.topQueries} columns={[
                { head: "Search", cell: q => <span className="font-medium">{q.query}</span> },
                { head: "Clicks", number: true, cell: q => count(q.clicks) },
                { head: "Shown", number: true, cell: q => count(q.impressions) },
                { head: "Position", number: true, cell: q => q.position },
              ]} />
            ) : <Empty title="No searches in these dates" />}
          </Panel>
          <Panel flush title="Top pages in search">
            {gsc.topPages.length ? (
              <DataTable caption="Top pages in search" id={p => p.page} rows={gsc.topPages} columns={[
                { head: "Page", cell: p => <span className="font-medium">{p.page.replace(/^https?:\/\/(www\.)?hexacv\.online/, "") || "/"}</span> },
                { head: "Clicks", number: true, cell: p => count(p.clicks) },
                { head: "Clicks when shown", number: true, cell: p => `${p.ctr}%` },
                { head: "Position", number: true, cell: p => p.position },
              ]} />
            ) : <Empty title="No pages in search yet" />}
          </Panel>
        </div>
      )}

      <Panel flush title="Setup" about="What has to be in place for the numbers above.">
        <ul className="divide-y divide-border-subtle border-t border-border-subtle">
          <Item ok={analyticsAvailable} name="Google Analytics tag on the site">{analyticsAvailable ? "VITE_GA_MEASUREMENT_ID is set. It loads after a visitor accepts cookies." : "Add VITE_GA_MEASUREMENT_ID where the site is built, then release again."}</Item>
          <Item ok={Boolean(import.meta.env.VITE_GSC_VERIFICATION)} name="Search Console tag">{import.meta.env.VITE_GSC_VERIFICATION ? "VITE_GSC_VERIFICATION is set." : "Not needed if hexacv.online is verified through DNS."}</Item>
          <Item ok={Boolean(r?.configured.serviceAccount)} name="Reporting service account">{r?.configured.serviceAccount ? `${r.configured.serviceAccountEmail}. It needs Viewer access in both Google tools.` : "Add GOOGLE_REPORTING_SA_JSON in Settings."}</Item>
          <Item ok={Boolean(r?.configured.gaPropertyId && r.configured.gscSiteUrl)} name="Properties">{`Google Analytics property ${r?.configured.gaPropertyId ? "set" : "missing"}. Search Console property ${r?.configured.gscSiteUrl ? "set" : "missing"}.`}</Item>
          {pages.data && <Item ok={pages.data.robots && pages.data.urls > 0} name="Files for search engines">{`robots.txt ${pages.data.robots ? "is served" : "is missing"}. The sitemap lists ${count(pages.data.urls)} pages.`}</Item>}
        </ul>
      </Panel>

      <Panel flush title="Public pages" about="Each page is read as a search engine gets it. A local development server serves an empty page, so these pass only on a built site.">
        <Loaded query={pages}>
          <DataTable caption="Public pages" id={p => p.path} rows={pages.data?.pages ?? []} columns={[
            { head: "Page", cell: p => <a href={p.path} className={link}>{p.path}</a> },
            { head: "Title", cell: p => p.title },
            { head: "Checks", cell: p => p.problems.length ? <><Status of="warn">{p.problems.length} to fix</Status><span className="mt-1 block text-[13px] text-muted-foreground">{p.problems.join("; ")}</span></> : <Status of="ok">All pass</Status> },
          ]} />
        </Loaded>
      </Panel>
    </>
  );
}

function Item({ ok, name, children }: { ok: boolean; name: string; children: ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-4 px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{name}</p>
        <p className={`${muted} [overflow-wrap:anywhere]`}>{children}</p>
      </div>
      <Status of={ok ? "ok" : "warn"}>{ok ? "Set" : "Check"}</Status>
    </li>
  );
}
