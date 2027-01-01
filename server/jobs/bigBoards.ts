/**
 * Career sites of very large employers, which have no open list to read in one
 * go. Only pages their robots.txt allows are read: the sitemap, which says what
 * is open, the search pages and the job pages. One request at a time, with a
 * pause, and a run stops after a while; the next one carries on.
 */
import { fetchText, SourceError, type FetchDeps } from "./http";
import { findCities, htmlToText, placeOf, type RawJob } from "./normalize";
import type { FetchResult, JobProvider, SourceRef } from "./providers";

const PAUSE_MS = 250;
/** Newest jobs taken from one employer, so a few of them don't fill the whole list. */
export const BIG_BOARD_JOBS = 500;
/** One employer's share of a run. */
const RUN_MS = 90_000;

type Listed = { externalId: string; url: string; title: string; location: string; country: string | null; postedAt: string | null };
type Known = ((externalId: string) => boolean) | undefined;

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const plain = (html: string) => htmlToText(html.replace(/\s*\n\s*/g, " ")).replace(/\s+/g, " ").trim();

function reader(deps: FetchDeps = {}) {
  const started = Date.now();
  const state = {
    requests: 0,
    late: () => Date.now() - started > RUN_MS,
    async get(url: string) {
      if (state.requests++) await (deps.sleep ?? wait)(PAUSE_MS);
      return fetchText(url, deps);
    },
  };
  return state;
}
type Reader = ReturnType<typeof reader>;

/** What is inside the element that starts at `from`, with its nested ones. */
function inside(html: string, from: number, tag: string): string {
  const start = html.indexOf(">", from) + 1;
  const tags = new RegExp(`<(/?)${tag}\\b`, "gi");
  tags.lastIndex = start;
  for (let depth = 1, match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[1] ? -1 : 1;
    if (!depth) return html.slice(start, match.index);
  }
  return "";
}

/** Opens new listings until the time is up. One that can't be read is left for the next run. */
async function openNew(read: Reader, fresh: Listed[], open: (job: Listed) => Promise<RawJob | "elsewhere" | null>) {
  const jobs: RawJob[] = [];
  const elsewhere: string[] = [];
  let failed = 0;
  let tried = 0;
  for (const job of fresh) {
    if (read.late()) break;
    tried++;
    try {
      const raw = await open(job);
      if (raw === "elsewhere") elsewhere.push(job.externalId);
      else if (raw) jobs.push(raw);
      else failed++;
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      failed++;
    }
  }
  if (failed >= 5 && !jobs.length && !elsewhere.length) throw new SourceError("The job pages could not be read; the site may have changed.");
  return { jobs, elsewhere, more: tried < fresh.length };
}

const keep = (open: Iterable<string>, known: Known) =>
  Array.from(open).filter(id => known?.(id)).map(externalId => ({ externalId, closesAt: null }));

/* SuccessFactors career sites: Deloitte, EY, HCLTech, Wipro. The token is the site's address. */

/** Job links in a sitemap, newest first. Numbers only go up. */
export function sitemapJobs(xml: string): Array<{ externalId: string; url: string; slug: string }> {
  return Array.from(xml.matchAll(/<loc>\s*(https:\/\/[^<\s]+\/job\/([^/<]+)\/(\d+)\/?)\s*<\/loc>/g), m => ({
    externalId: m[3],
    url: m[1].replace(/&amp;/g, "&"),
    slug: m[2],
  })).sort((a, b) => Number(b.externalId) - Number(a.externalId));
}

/** The rows of a search page. */
export function searchRows(html: string, origin: string): Listed[] {
  return html.split(/(?=<tr class="data-row")/).slice(1).flatMap(row => {
    const link = /<a href="(\/[^"]*\/(\d+)\/?)" class="jobTitle-link"[^>]*>([\s\S]*?)<\/a>/.exec(row);
    if (!link) return [];
    const location = plain(/headers="hdrLocation"[\s\S]*?class="jobLocation"[^>]*>([\s\S]*?)<\/span>/.exec(row)?.[1] ?? "");
    return [{
      externalId: link[2],
      url: origin + link[1].replace(/&amp;/g, "&"),
      title: plain(link[3]),
      location,
      country: /,\s*([A-Z]{2})(?:,|$)/.exec(location.replace(/^[^,]*/, "").replace(/,\s*[A-Z]{2}(?=,\s*[A-Z]{2}\b)/, ""))?.[1] ?? null,
      postedAt: plain(/class="jobDate[^"]*"[^>]*>([^<]*)/.exec(row)?.[1] ?? "") || null,
    }];
  });
}

/** "Bengaluru-DEVELOPER-L4-IND-560035": a title and a city, which is all some sites let us read. */
export function jobFromSlug(slug: string): { title: string; location: string } | null {
  let words: string;
  try {
    words = decodeURIComponent(slug).replace(/-/g, " ").replace(/\s+/g, " ").trim();
  } catch {
    return null;
  }
  const said = /^(.+?) IND(?: \d{6})?$/.exec(words)?.[1];
  if (!said) return null;
  const city = /^(?:(?:New|Navi|Greater) )?\S+/.exec(said)![0];
  const title = findCities(city).length ? said.slice(city.length).trim() : said;
  return title ? { title, location: findCities(city).length ? `${city}, India` : "India" } : null;
}

const meta = (html: string, name: string) => new RegExp(`itemprop="${name}" content="([^"]*)"`).exec(html)?.[1] || null;

export function jobPage(html: string) {
  const at = html.search(/<\w+[^>]*itemprop="description"/);
  const tag = at < 0 ? "" : /^<(\w+)/.exec(html.slice(at, at + 20))?.[1] ?? "";
  // Sites without labelled fields show the country, then the city, beside the title.
  const shown = Array.from(html.matchAll(/<span xml:lang[^>]*class="rtltextaligneligible"[^>]*>([^<]{1,120})<\/span>/g), m => plain(m[1])).filter(Boolean);
  const title = plain(/itemprop="title"[^>]*>([^<]*)/.exec(html)?.[1] ?? "");
  return {
    title,
    description: tag ? htmlToText(inside(html, at, tag).replace(/\s*\n\s*/g, " ")) : "",
    places: Array.from(new Set(shown.filter(words => words !== title))).slice(0, 2),
    postedAt: meta(html, "datePosted"),
    closesAt: meta(html, "validThrough"),
  };
}

const day = (value: string | null) => {
  const date = new Date(value ?? "");
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

export const successfactors: JobProvider = {
  complete: true,
  async fetchJobs(source, deps, known, elsewhere) {
    const read = reader(deps);
    const base = `https://${source.token}`;
    const origin = new URL(base).origin;
    const open = sitemapJobs(await read.get(`${origin}/sitemap.xml`));
    if (!open.length) throw new SourceError("The site's job list could not be read.");
    const isOpen = new Set(open.map(job => job.externalId));
    const kept = keep(isOpen, known);

    // Title and city are in the link, and the page itself can't be read.
    const named = open.flatMap(job => {
      const said = jobFromSlug(job.slug);
      return said ? [{ ...job, ...said }] : [];
    });
    if (named.length > open.length / 4) {
      const jobs = named.slice(0, BIG_BOARD_JOBS).filter(job => !known?.(job.externalId)).map((job): RawJob => ({
        externalId: job.externalId,
        title: job.title,
        company: source.company,
        location: job.location,
        country: "IN",
        descriptionText: `${source.company} shows the full job on its own site. Open it there to read what the job needs.`,
        applyUrl: job.url,
      }));
      return { jobs, kept, requests: read.requests };
    }

    const found = new Map<string, Listed>();
    for (let start = 0; start < BIG_BOARD_JOBS; start += 25) {
      const rows = searchRows(await read.get(`${base}/search/?q=&locationsearch=India&sortColumn=referencedate&sortDirection=desc&startrow=${start}`), origin);
      rows.forEach(row => found.set(row.externalId, row));
      if (rows.length < 25) break;
    }
    const listed = found.size
      ? Array.from(found.values()).filter(job => isOpen.has(job.externalId))
      : open.slice(0, BIG_BOARD_JOBS).map((job): Listed => ({ ...job, title: "", location: "", country: null, postedAt: null }));

    const fresh = listed.filter(job => !known?.(job.externalId) && !elsewhere?.(job.externalId));
    const result = await openNew(read, fresh, async job => {
      const page = jobPage(await read.get(job.url));
      const title = job.title || page.title;
      const location = job.location || page.places.slice().reverse().join(", ");
      if (!title || !page.description) return null;
      if (!placeOf(location, job.country)) return location ? "elsewhere" : null;
      return {
        externalId: job.externalId,
        title,
        company: source.company,
        location,
        country: job.country,
        descriptionText: page.description,
        applyUrl: job.url,
        postedAt: job.postedAt ?? page.postedAt,
        closesAt: day(page.closesAt),
      };
    });
    return { ...result, kept, requests: read.requests };
  },
};

/* Phenom career sites: PwC, Quest Global. The token is the address up to the language, like jobs-ta.pwc.com/global/en. */

/** The data a page carries for its own scripts. */
export function pageData(html: string): any {
  const at = html.search(/phApp\.ddo\s*=\s*\{/);
  if (at < 0) return null;
  const start = html.indexOf("{", at);
  const end = html.indexOf("; phApp.", start);
  try {
    return JSON.parse(html.slice(start, end < 0 ? undefined : end));
  } catch {
    return null;
  }
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

async function phenomOpen(read: Reader, source: SourceRef): Promise<Set<string>> {
  const base = `https://${source.token}`;
  const ids = (xml: string) => Array.from(xml.matchAll(/\/job\/([^/<\s]+)/g), m => m[1]);
  const index = await read.get(`${base}/sitemap.xml`);
  const open = new Set(ids(index));
  const parts = Array.from(index.matchAll(/<loc>\s*([^<\s]+\.xml)\s*<\/loc>/g), m => m[1]).filter(url => url.startsWith(`${base}/`));
  for (const url of parts.slice(0, 20)) ids(await read.get(url)).forEach(id => open.add(id));
  return open;
}

export const phenom: JobProvider = {
  complete: true,
  async fetchJobs(source, deps, known, elsewhere): Promise<FetchResult> {
    const read = reader(deps);
    const base = `https://${source.token}`;
    const open = await phenomOpen(read, source);
    if (!open.size) throw new SourceError("The site's job list could not be read.");

    const found = new Map<string, Listed>();
    for (let from = 0; from < BIG_BOARD_JOBS; from += 10) {
      const search = pageData(await read.get(`${base}/search-results?from=${from}&s=1`))?.eagerLoadRefineSearch;
      const rows = search?.data?.jobs;
      if (!Array.isArray(rows)) throw new SourceError("Unexpected answer from the career site");
      for (const row of rows) {
        const id = text(row.jobId);
        const location = text(row.location) || text(row.cityStateCountry) || [text(row.city), text(row.country)].filter(Boolean).join(", ");
        if (!id || !placeOf(location, text(row.country))) continue;
        found.set(id, { externalId: id, url: `${base}/job/${encodeURIComponent(id)}`, title: text(row.title), location, country: text(row.country) || null, postedAt: text(row.postedDate) || null });
      }
      if (from + rows.length >= Number(search.totalHits) || !rows.length) break;
    }

    const fresh = Array.from(found.values()).filter(job => open.has(job.externalId) && !known?.(job.externalId) && !elsewhere?.(job.externalId));
    const result = await openNew(read, fresh, async job => {
      const page = pageData(await read.get(job.url))?.jobDetail?.data?.job;
      const description = text(page?.description) || text(page?.jobDescription);
      if (!description) return null;
      return {
        externalId: job.externalId,
        title: job.title,
        company: source.company,
        location: job.location,
        country: job.country,
        descriptionHtml: description,
        applyUrl: job.url,
        postedAt: job.postedAt,
        employmentType: text(page.type) || null,
      };
    });
    return { ...result, kept: keep(open, known), requests: read.requests };
  },
};
