/** One adapter per job source. Only official, keyed or openly published lists. */
import type { JobSourceType } from "@shared/jobs";
import { fetchJson, SourceError, type FetchDeps } from "./http";
import type { RawJob } from "./normalize";
import { infopark, technopark } from "./parks";

export type SourceRef = {
  type: JobSourceType;
  /** Board token for Greenhouse and Lever; search query for JSearch. */
  token: string;
  company: string;
};

export type FetchResult = {
  jobs: RawJob[];
  /** Metered requests used, for quota tracking. */
  requests: number;
  /** Listings still open that weren't opened again. */
  kept?: Array<{ externalId: string; closesAt: string | null }>;
  /** More new listings are waiting than one run takes. */
  more?: boolean;
};

export interface JobProvider {
  /** True when one fetch returns every open job, so missing ones have closed. */
  complete: boolean;
  /** `known` says which listings are already held, so they aren't opened again. */
  fetchJobs(source: SourceRef, deps?: FetchDeps, known?: (externalId: string) => boolean): Promise<FetchResult>;
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);

const greenhouse: JobProvider = {
  complete: true,
  async fetchJobs(source, deps) {
    const body: any = await fetchJson(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(source.token)}/jobs?content=true`,
      {},
      deps
    );
    if (!Array.isArray(body?.jobs)) throw new SourceError("Unexpected Greenhouse response");
    return {
      requests: 1,
      jobs: body.jobs.map((job: any): RawJob => ({
        externalId: String(job.id ?? ""),
        title: text(job.title),
        company: source.company || text(job.company_name),
        location: text(job.location?.name),
        descriptionHtml: text(job.content),
        applyUrl: text(job.absolute_url),
        postedAt: job.first_published ?? null,
      })),
    };
  },
};

function leverSalary(range: any): string | null {
  if (!range?.min || !range?.currency) return null;
  const amount = (n: number) => n.toLocaleString("en-IN");
  const upper = range.max ? `–${amount(range.max)}` : "";
  const interval = text(range.interval).replace(/[-_]/g, " ");
  return `${range.currency} ${amount(range.min)}${upper}${interval ? ` (${interval})` : ""}`;
}

const lever: JobProvider = {
  complete: true,
  async fetchJobs(source, deps) {
    const body = await fetchJson(
      `https://api.lever.co/v0/postings/${encodeURIComponent(source.token)}?mode=json`,
      {},
      deps
    );
    if (!Array.isArray(body)) throw new SourceError("Unexpected Lever response");
    return {
      requests: 1,
      jobs: body.map((job: any): RawJob => {
        const places = list(job.categories?.allLocations).filter(Boolean);
        const sections = list(job.lists)
          .map((s: any) => `<h3>${text(s.text)}</h3><ul>${text(s.content)}</ul>`)
          .join("");
        return {
          externalId: text(job.id),
          title: text(job.text),
          company: source.company,
          location: places.length ? places.join(" / ") : text(job.categories?.location),
          country: text(job.country) || null,
          workplaceType: text(job.workplaceType),
          descriptionHtml: `${text(job.description)}${sections}${text(job.additional)}`,
          applyUrl: text(job.hostedUrl) || text(job.applyUrl),
          postedAt: typeof job.createdAt === "number" ? job.createdAt : null,
          employmentType: text(job.categories?.commitment) || null,
          salary: leverSalary(job.salaryRange),
        };
      }),
    };
  },
};

const JSEARCH_HOST = "jsearch.p.rapidapi.com";

function jsearchSalary(job: any): string | null {
  if (!job.job_min_salary) return null;
  const amount = (n: number) => n.toLocaleString("en-IN");
  const upper = job.job_max_salary ? `–${amount(job.job_max_salary)}` : "";
  const currency = text(job.job_salary_currency);
  const period = text(job.job_salary_period).toLowerCase();
  return `${currency} ${amount(job.job_min_salary)}${upper}${period ? ` (${period})` : ""}`.trim();
}

export function isJSearchConfigured(): boolean {
  return !!process.env.RAPIDAPI_KEY;
}

const jsearch: JobProvider = {
  complete: false,
  async fetchJobs(source, deps) {
    const key = process.env.RAPIDAPI_KEY;
    if (!key) throw new SourceError("JSearch is not configured (RAPIDAPI_KEY is missing)");
    const params = new URLSearchParams({
      query: source.token,
      country: "in",
      num_pages: "1",
      date_posted: "week",
      job_requirements: "under_3_years_experience,no_experience",
    });
    const init = { headers: { "x-rapidapi-key": key, "x-rapidapi-host": JSEARCH_HOST } };
    const call = (path: string) => fetchJson(`https://${JSEARCH_HOST}${path}?${params}`, init, deps);

    // RapidAPI listings use /search-v2 (cursor paging) or the older /search.
    let requests = 1;
    let body: any;
    try {
      body = await call("/search-v2");
    } catch (error) {
      if (!(error instanceof SourceError) || error.status !== 404) throw error;
      requests = 2;
      body = await call("/search");
    }
    const rows = Array.isArray(body?.data) ? body.data : body?.data?.jobs;
    if (!Array.isArray(rows)) throw new SourceError("Unexpected JSearch response");

    return {
      requests,
      jobs: rows.map((job: any): RawJob => ({
        externalId: text(job.job_id),
        title: text(job.job_title),
        company: text(job.employer_name),
        location:
          [job.job_city, job.job_state].filter(Boolean).join(", ") || text(job.job_location),
        country: text(job.job_country) || null,
        remote: job.job_is_remote === true,
        descriptionText: text(job.job_description),
        applyUrl: text(job.job_apply_link),
        postedAt: text(job.job_posted_at_datetime_utc) || null,
        employmentType: text(job.job_employment_type) || null,
        salary: jsearchSalary(job),
        publisher: text(job.job_publisher) || null,
      })),
    };
  },
};

export const PROVIDERS: Record<JobSourceType, JobProvider> = { greenhouse, lever, jsearch, technopark, infopark };
