/** What each public page sends to search engines, read from this site as it is now. */
import { useQuery } from "@tanstack/react-query";
import { analyticsAvailable } from "@/lib/analytics";
import { HOME_META, SEO_PAGES } from "@/lib/marketing";
import { Block, muted, State, Table } from "./parts";

const PAGES = [{ path: "/", ...HOME_META }, ...SEO_PAGES];

async function check() {
  const sitemap = await fetch("/sitemap.xml").then(r => r.text());
  const robots = await fetch("/robots.txt").then(r => r.text());
  const pages = await Promise.all(
    PAGES.map(async page => {
      const response = await fetch(page.path);
      const doc = new DOMParser().parseFromString(
        await response.text(),
        "text/html"
      );
      const meta = (name: string) =>
        doc.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ??
        "";
      const problems: string[] = [];
      if (!response.ok) problems.push(`answers ${response.status}`);
      if (doc.title !== page.title) problems.push("served title differs");
      if (page.title.length > 60)
        problems.push(`title is ${page.title.length} characters`);
      if (page.description.length > 160)
        problems.push(`description is ${page.description.length} characters`);
      if (meta("description") !== page.description)
        problems.push("served description differs");
      if (!doc.querySelector('link[rel="canonical"]'))
        problems.push("no canonical link");
      if (doc.querySelectorAll("h1").length !== 1)
        problems.push(
          `${doc.querySelectorAll("h1").length} headings of level 1`
        );
      if (meta("robots").includes("noindex")) problems.push("marked noindex");
      if (
        !sitemap.includes(`${page.path === "/" ? ".online/" : page.path}</loc>`)
      )
        problems.push("not in the sitemap");
      return { path: page.path, title: page.title, problems };
    })
  );
  return {
    pages,
    urls: sitemap.split("<loc>").length - 1,
    robots: robots.startsWith("User-agent"),
  };
}

export default function Seo() {
  const query = useQuery({
    queryKey: ["admin-seo"],
    queryFn: check,
    retry: false,
  });
  const data = query.data;
  return (
    <div>
      <Block title="Search and analytics setup">
        <ul className="space-y-1 text-sm">
          <li>
            Google Analytics:{" "}
            {analyticsAvailable
              ? "measurement ID set; loads after consent"
              : "not set (VITE_GA_MEASUREMENT_ID)"}
          </li>
          <li>
            Search Console tag:{" "}
            {import.meta.env.VITE_GSC_VERIFICATION
              ? "set"
              : "not set (VITE_GSC_VERIFICATION)"}
          </li>
          {data && (
            <li>
              robots.txt: {data.robots ? "served" : "missing"}, sitemap:{" "}
              {data.urls} addresses
            </li>
          )}
        </ul>
        <p className={`${muted} mt-2`}>
          Indexing and search performance are only in{" "}
          <a
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Search Console
          </a>
          . Visitors, countries and devices are only in{" "}
          <a
            href="https://analytics.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Google Analytics
          </a>
          .
        </p>
      </Block>
      <Block title="Public pages">
        <State query={query}>
          <Table
            caption="Public pages"
            head={["Page", "Title", "Checks"]}
            rows={(data?.pages ?? []).map(page => ({
              id: page.path,
              cells: [
                <a href={page.path} className="text-primary underline">
                  {page.path}
                </a>,
                page.title,
                page.problems.length ? (
                  <span className="text-destructive">
                    {page.problems.join("; ")}
                  </span>
                ) : (
                  <span className="text-success">All checks pass</span>
                ),
              ],
            }))}
          />
        </State>
        <p className={`${muted} mt-2`}>
          A local development server serves an empty shell, so the served-page
          checks pass only on a built site.
        </p>
      </Block>
    </div>
  );
}
