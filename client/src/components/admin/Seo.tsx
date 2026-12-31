/** Live Google Analytics 4 + Search Console stats plus public-page SEO checks. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, ExternalLink } from "lucide-react";
import { analyticsAvailable } from "@/lib/analytics";
import { HOME_META, SEO_PAGES } from "@/lib/marketing";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { SkeletonStats } from "@/shared/ui/DynamicLoader";
import { Block, Card, muted, Stat, State, Stats, Table } from "./parts";

const PAGES = [{ path: "/", ...HOME_META }, ...SEO_PAGES];
const RANGES = [7, 28, 90] as const;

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

function StatusItem({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-2.5 text-sm">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--verified-green)]" aria-hidden />
      ) : (
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--warning)]" aria-hidden />
      )}
      <span>
        <strong className="font-medium text-foreground">{label}:</strong>{" "}
        <span className="text-muted-foreground">{detail}</span>
      </span>
    </li>
  );
}

export default function Seo() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(28);
  const seoQuery = useQuery({ queryKey: ["admin-seo"], queryFn: check, retry: false });
  const report = trpc.admin.googleReporting.useQuery({ days });
  const seoData = seoQuery.data;
  const r = report.data;

  const missingReporting =
    r && (!r.configured.serviceAccount || (!r.configured.gaPropertyId && !r.configured.gscSiteUrl));

  return (
    <div className="space-y-5">
      {/* Range switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-full border border-border-subtle bg-muted p-1"
          role="group"
          aria-label="Analytics date range"
        >
          {RANGES.map(value => {
            const active = days === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setDays(value)}
                className={`rounded-lg h-9 pointer-coarse:h-11 px-3 text-[13px] font-medium ${
                  active
                    ? "bg-card text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {value}D
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          <Button variant="outline" size="sm" className="h-9 rounded-lg px-3" onClick={() => void report.refetch()}>
            Refresh stats
          </Button>
          <a
            href="https://analytics.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            GA4 <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
          <a
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Search Console <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </div>
      </div>

      {/* Connection status checklist */}
      <Card
        title="Search & analytics setup"
        description="Tracking IDs live on Vercel; read-only reporting credentials live encrypted in Admin → Config & Keys."
      >
        <ul className="space-y-2">
          <StatusItem
            ok={analyticsAvailable}
            label="Frontend GA4 tag"
            detail={
              analyticsAvailable
                ? "VITE_GA_MEASUREMENT_ID set (loads after cookie consent)."
                : "Not set on Vercel (add VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX and redeploy)."
            }
          />
          <StatusItem
            ok={Boolean(import.meta.env.VITE_GSC_VERIFICATION)}
            label="Search Console meta tag"
            detail={
              import.meta.env.VITE_GSC_VERIFICATION
                ? "VITE_GSC_VERIFICATION set."
                : "Optional if domain hexacv.online is verified via DNS."
            }
          />
          <StatusItem
            ok={Boolean(r?.configured.serviceAccount)}
            label="Reporting service account"
            detail={
              r?.configured.serviceAccount
                ? `Configured (${r.configured.serviceAccountEmail}). Grant Viewer access in GA4 & Search Console.`
                : "Not set (add GOOGLE_REPORTING_SA_JSON in Admin → Config & Keys → Analytics & SEO)."
            }
          />
          <StatusItem
            ok={Boolean(r?.configured.gaPropertyId && r?.configured.gscSiteUrl)}
            label="Property IDs"
            detail={`GA4 Property ID: ${r?.configured.gaPropertyId ? "set" : "missing"} · Search Console Property: ${r?.configured.gscSiteUrl ? "set" : "missing"}.`}
          />
          {seoData && (
            <StatusItem
              ok={seoData.robots && seoData.urls > 0}
              label="Crawl files"
              detail={`robots.txt: ${seoData.robots ? "served" : "missing"}, sitemap: ${seoData.urls} URLs.`}
            />
          )}
        </ul>
      </Card>

      {/* Live GA4 stats */}
      <Card
        title="Google Analytics (GA4)"
        description={`Real visitor traffic over the last ${days} days from Google Analytics Data API.`}
      >
        <State query={report} skeleton={<SkeletonStats count={4} />}>
          {r?.ga4?.ok ? (
            <div className="space-y-5">
              <Stats>
                <Stat label="Active users" value={r.ga4.summary.activeUsers.toLocaleString("en-IN")} tone="primary" />
                <Stat label="New users" value={r.ga4.summary.newUsers.toLocaleString("en-IN")} />
                <Stat label="Sessions" value={r.ga4.summary.sessions.toLocaleString("en-IN")} />
                <Stat
                  label="Page views"
                  value={r.ga4.summary.pageViews.toLocaleString("en-IN")}
                  note={`Avg session ${fmtDuration(r.ga4.summary.avgSessionSeconds)}`}
                />
              </Stats>
              <div className="grid gap-5 lg:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">Top pages</h3>
                  {r.ga4.topPages.length ? (
                    <Table
                      caption="GA4 top pages"
                      head={["Page", "Views", "Users"]}
                      rows={r.ga4.topPages.map(p => ({
                        id: p.path,
                        cells: [p.path, p.views.toLocaleString("en-IN"), p.users.toLocaleString("en-IN")],
                      }))}
                    />
                  ) : (
                    <p className={muted}>No page views recorded in this range.</p>
                  )}
                </div>
                <div className="space-y-5">
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-foreground">Traffic channels</h3>
                    {r.ga4.channels.length ? (
                      <Table
                        caption="GA4 traffic channels"
                        head={["Channel", "Sessions", "Users"]}
                        rows={r.ga4.channels.map(c => ({
                          id: c.channel,
                          cells: [c.channel, c.sessions.toLocaleString("en-IN"), c.users.toLocaleString("en-IN")],
                        }))}
                      />
                    ) : (
                      <p className={muted}>No channel data yet.</p>
                    )}
                  </div>
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-foreground">Top countries</h3>
                    {r.ga4.countries.length ? (
                      <Table
                        caption="GA4 top countries"
                        head={["Country", "Users"]}
                        rows={r.ga4.countries.map(c => ({
                          id: c.country,
                          cells: [c.country, c.users.toLocaleString("en-IN")],
                        }))}
                      />
                    ) : (
                      <p className={muted}>No country data yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : r?.ga4 && !r.ga4.ok ? (
            <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              GA4 error: {r.ga4.reason}
            </div>
          ) : (
            <p className={muted}>
              {missingReporting
                ? "Connect GA_PROPERTY_ID and GOOGLE_REPORTING_SA_JSON in Admin → Config & Keys → Analytics & SEO to show live visitor stats here."
                : "Add GA_PROPERTY_ID in Admin → Config & Keys to enable GA4 stats."}
            </p>
          )}
        </State>
      </Card>

      {/* Live Search Console stats */}
      <Card
        title="Google Search Console (SEO)"
        description={`Real search clicks, impressions, CTR, and rankings over the last ${days} days (~2-day Google lag).`}
      >
        <State query={report} skeleton={<SkeletonStats count={4} />}>
          {r?.gsc?.ok ? (
            <div className="space-y-5">
              <Stats>
                <Stat label="Clicks" value={r.gsc.summary.clicks.toLocaleString("en-IN")} tone="success" />
                <Stat label="Impressions" value={r.gsc.summary.impressions.toLocaleString("en-IN")} />
                <Stat label="CTR" value={`${r.gsc.summary.ctr}%`} />
                <Stat label="Avg position" value={r.gsc.summary.position || "—"} />
              </Stats>
              <div className="grid gap-5 lg:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">Top search queries</h3>
                  {r.gsc.topQueries.length ? (
                    <Table
                      caption="Search Console top queries"
                      head={["Query", "Clicks", "Impr.", "Pos."]}
                      rows={r.gsc.topQueries.map(q => ({
                        id: q.query,
                        cells: [q.query, q.clicks, q.impressions, q.position],
                      }))}
                    />
                  ) : (
                    <p className={muted}>No search queries recorded in this range.</p>
                  )}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">Top search pages</h3>
                  {r.gsc.topPages.length ? (
                    <Table
                      caption="Search Console top pages"
                      head={["Page", "Clicks", "CTR", "Pos."]}
                      rows={r.gsc.topPages.map(p => ({
                        id: p.page,
                        cells: [
                          <span className="break-all text-xs">{p.page.replace(/^https?:\/\/(www\.)?hexacv\.online/, "") || "/"}</span>,
                          p.clicks,
                          `${p.ctr}%`,
                          p.position,
                        ],
                      }))}
                    />
                  ) : (
                    <p className={muted}>No indexed search pages recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          ) : r?.gsc && !r.gsc.ok ? (
            <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              Search Console error: {r.gsc.reason}
            </div>
          ) : (
            <p className={muted}>
              {missingReporting
                ? "Connect GSC_SITE_URL and GOOGLE_REPORTING_SA_JSON in Admin → Config & Keys → Analytics & SEO to show live search clicks and keywords here."
                : "Add GSC_SITE_URL in Admin → Config & Keys to enable Search Console stats."}
            </p>
          )}
        </State>
      </Card>

      {/* Existing live HTML/meta checks */}
      <Block title="Public pages">
        <State query={seoQuery}>
          <Table
            caption="Public pages"
            head={["Page", "Title", "Checks"]}
            rows={(seoData?.pages ?? []).map(page => ({
              id: page.path,
              cells: [
                <a href={page.path} className="text-primary underline">
                  {page.path}
                </a>,
                page.title,
                page.problems.length ? (
                  <span className="text-destructive">{page.problems.join("; ")}</span>
                ) : (
                  <span className="text-success">All checks pass</span>
                ),
              ],
            }))}
          />
        </State>
        <p className={`${muted} mt-2`}>
          A local development server serves an empty shell, so the served-page checks pass only on a built site.
        </p>
      </Block>
    </div>
  );
}
