/**
 * The job lists of Kerala's two IT parks. Each run reads the whole list, then
 * opens only the listings it hasn't seen, at no more than two requests a second.
 */
import { fetchText, SourceError, type FetchDeps } from "./http";
import { htmlToText, type RawJob } from "./normalize";
import type { JobProvider } from "./providers";

const PAUSE_MS = 500;
/** New listings opened in one run; the rest follow on the next. */
export const DETAILS_PER_RUN = 200;
const MAX_LIST_PAGES = 60;

type Listed = { externalId: string; closesAt: string | null };

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** One request at a time with a pause before each, so a park is never hurried. */
const politely = (deps: FetchDeps = {}) => async (url: string) => {
  await (deps.sleep ?? wait)(PAUSE_MS);
  return fetchText(url, deps);
};

const plain = (html: string) => htmlToText(html.replace(/\s*\n\s*/g, " ")).replace(/\n/g, " ").trim();

/** "25-Dec-2026" and "25,Dec 2026" as 2026-12-25, or null. */
export function parkDate(value: string): string | null {
  const match = /(\d{1,2})[-, ]+([A-Za-z]{3})[a-z]*[-, ]+(\d{4})/.exec(value);
  const month = match ? "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(match[2].toLowerCase()) / 3 : -1;
  return match && Number.isInteger(month) && month >= 0
    ? `${match[3]}-${String(month + 1).padStart(2, "0")}-${match[1].padStart(2, "0")}`
    : null;
}

/** Opens the listings not already held. One that can't be read is left for the next run. */
async function openNew<T extends Listed>(
  listed: T[],
  known: ((externalId: string) => boolean) | undefined,
  open: (job: T) => Promise<RawJob | null>
) {
  const fresh = listed.filter(job => !known?.(job.externalId));
  const jobs: RawJob[] = [];
  let failed = 0;
  for (const job of fresh.slice(0, DETAILS_PER_RUN)) {
    try {
      const raw = await open(job);
      if (raw) jobs.push(raw);
      else failed++;
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      failed++;
    }
  }
  // Pages that stopped reading alike mean the site changed: say so rather than look empty.
  if (failed >= 5 && !jobs.length) throw new SourceError("The job pages could not be read; the site may have changed.");
  return {
    jobs,
    kept: listed.filter(job => known?.(job.externalId)).map(({ externalId, closesAt }) => ({ externalId, closesAt })),
    more: fresh.length > DETAILS_PER_RUN,
  };
}

const section = (html: string, heading: string) =>
  new RegExp(`<h2[^>]*>\\s*${heading}\\s*</h2>([\\s\\S]*?)</section>`, "i").exec(html)?.[1] ?? "";

/** A Technopark job page: what it says, and the address shown beside it. */
export function technoparkDetail(html: string) {
  return {
    description: ["Brief Description", "Preferred Skills"]
      .map(heading => htmlToText(section(html, heading).replace(/\s*\n\s*/g, " ")))
      .filter(Boolean)
      .join("\n\n"),
    email: /Contact Email<\/p>\s*<a href="mailto:([^"?]+)/i.exec(html)?.[1] ?? null,
  };
}

export const technopark: JobProvider = {
  complete: true,
  async fetchJobs(_source, deps, known) {
    const get = politely(deps);
    const listed: Array<Listed & { title: string; company: string; postedAt: string | null; walkIn: boolean }> = [];
    let requests = 0;
    for (let page = 1, last = 1; page <= last; page++) {
      requests++;
      let body: any;
      try {
        body = JSON.parse(await get(`https://technopark.in/api/paginated-jobs?page=${page}`));
      } catch (error) {
        if (error instanceof SourceError) throw error;
        throw new SourceError("Unexpected Technopark response");
      }
      if (!Array.isArray(body?.data)) throw new SourceError("Unexpected Technopark response");
      last = Math.min(Number(body.last_page) || 1, MAX_LIST_PAGES);
      for (const job of body.data) {
        listed.push({
          externalId: String(job.id ?? ""),
          title: String(job.job_title ?? ""),
          company: String(job.company?.company ?? ""),
          postedAt: job.posted_date ?? null,
          closesAt: job.closing_date ?? null,
          walkIn: !!job.is_walk_in,
        });
      }
    }

    const result = await openNew(listed, known, async job => {
      requests++;
      const url = `https://technopark.in/job-details/${encodeURIComponent(job.externalId)}`;
      const detail = technoparkDetail(await get(url));
      if (!detail.description && !detail.email) return null;
      return {
        ...job,
        location: "Technopark, Thiruvananthapuram, Kerala, India",
        descriptionText: detail.description,
        contactEmail: detail.email,
        applyUrl: url,
        publisher: "Technopark",
      };
    });
    return { requests, ...result };
  },
};

/** The cards on one page of Infopark's list. */
export function infoparkList(html: string) {
  return html
    .split(/(?=<div class="company-area job-area)/i)
    .slice(1)
    .flatMap(card => {
      const link = /href="(https:\/\/infopark\.in\/jobs\/[a-z0-9-]+\/[a-z0-9-]+)"/i.exec(card)?.[1];
      const title = plain(/<p class="comp-name[^"]*"[^>]*>([\s\S]*?)<\/p>/i.exec(card)?.[1] ?? "");
      const company = plain(/<p class="job-comp-name[^"]*"[^>]*>([\s\S]*?)<\/p>/i.exec(card)?.[1] ?? "");
      // The numbered link stays the same if a job is renamed, so it is the identity.
      const number = /company-jobs\/details\/(\d+\/\d+)/i.exec(card)?.[1];
      if (!link || !title || !company) return [];
      return [{
        externalId: number ?? link.slice("https://infopark.in/jobs/".length),
        link,
        title,
        company,
        campus: plain(/class="text-truncate">([\s\S]*?)<\/span>/i.exec(card)?.[1] ?? "") || "Infopark",
        postedAt: parkDate(/Created Date:([^<]*)/i.exec(card)?.[1] ?? ""),
        closesAt: parkDate(/End Date:([^<]*)/i.exec(card)?.[1] ?? ""),
      }];
    });
}

/** The listing itself, without the site's menus and footer. */
export function infoparkDetail(html: string): string {
  const start = html.search(/<div class="job-description"/i);
  const end = html.search(/<footer\b/i);
  if (start < 0 || end <= start) return "";
  // A hidden second copy of the description, as escaped markup, is left out.
  const body = html.slice(start, end).replace(/<div class="job-description d-none">[\s\S]*?<\/div>/gi, " ");
  return htmlToText(body.replace(/\s*\n\s*/g, " "));
}

export const infopark: JobProvider = {
  complete: true,
  async fetchJobs(_source, deps, known) {
    const get = politely(deps);
    const listed = new Map<string, ReturnType<typeof infoparkList>[number]>();
    let requests = 0;
    for (let page = 1, last = 1; page <= last; page++) {
      requests++;
      const html = await get(`https://infopark.in/companies-job?page=${page}`);
      const cards = infoparkList(html);
      // No cards where the site says there are some means the page changed.
      if (!cards.length && (page === 1 || page < last)) throw new SourceError("Unexpected Infopark response");
      cards.forEach(card => listed.set(card.externalId, card));
      const linked = Array.from(html.matchAll(/companies-job\?page=(\d+)/g), m => Number(m[1]));
      last = Math.min(Math.max(last, ...linked), MAX_LIST_PAGES);
    }

    const result = await openNew(Array.from(listed.values()), known, async job => {
      requests++;
      const description = infoparkDetail(await get(job.link));
      if (!description) return null;
      return {
        externalId: job.externalId,
        title: job.title,
        company: job.company,
        location: `${job.campus}, Kerala, India`,
        descriptionText: description,
        applyUrl: job.link,
        postedAt: job.postedAt,
        closesAt: job.closesAt,
        publisher: "Infopark",
      };
    });
    return { requests, ...result };
  },
};
