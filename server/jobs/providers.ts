/** One adapter per job source. Only official, keyed or openly published lists. */
import type { JobSourceType } from "@shared/jobs";
import { getConfigValue } from "../config/runtimeConfig";
import { fetchJson, SourceError, type FetchDeps } from "./http";
import { placeOf, type RawJob } from "./normalize";
import { BIG_BOARD_JOBS, phenom, successfactors } from "./bigBoards";
import { infopark, technopark } from "./parks";

export type SourceRef = {
  type: JobSourceType;
  /** Board token for company boards; search words for JSearch and Adzuna. */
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
  /** Listings opened and found to be in another country, so they aren't opened again. */
  elsewhere?: string[];
};

export interface JobProvider {
  /** True when one fetch returns every open job, so missing ones have closed. */
  complete: boolean;
  /** `known` says which listings are already held, so they aren't opened again. */
  fetchJobs(source: SourceRef, deps?: FetchDeps, known?: (externalId: string) => boolean, elsewhere?: (externalId: string) => boolean): Promise<FetchResult>;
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

function ashbySalary(comp: any): string | null {
  const summary = text(comp?.compensationTierSummary).trim();
  if (summary) return summary.slice(0, 120);
  const first = list(comp?.summaryComponents)[0];
  if (!first?.minValue || !first?.currencyCode) return null;
  const amount = (n: number) => n.toLocaleString("en-IN");
  const upper = first.maxValue ? `–${amount(first.maxValue)}` : "";
  const interval = text(first.interval).replace(/[_-]+/g, " ").toLowerCase();
  return `${first.currencyCode} ${amount(first.minValue)}${upper}${interval ? ` (${interval})` : ""}`;
}

const ashby: JobProvider = {
  complete: true,
  async fetchJobs(source, deps) {
    const body: any = await fetchJson(
      `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(source.token)}?includeCompensation=true`,
      {},
      deps
    );
    if (!Array.isArray(body?.jobs)) throw new SourceError("Unexpected Ashby response");
    return {
      requests: 1,
      // Ashby marks jobs the company does not want shown in lists.
      jobs: body.jobs.filter((job: any) => job?.isListed !== false).map((job: any): RawJob => {
        const extra = list(job.secondaryLocations).map((l: any) => text(l?.location)).filter(Boolean);
        const location = [text(job.location), ...extra].filter(Boolean).join(" / ");
        const workplace = text(job.workplaceType) || (job.isRemote === true ? "remote" : "");
        return {
          externalId: text(job.id),
          title: text(job.title),
          company: source.company || text(body.organizationName),
          location,
          remote: job.isRemote === true,
          workplaceType: workplace || null,
          descriptionHtml: text(job.descriptionHtml),
          descriptionText: text(job.descriptionPlain),
          applyUrl: text(job.jobUrl) || text(job.applyUrl),
          postedAt: text(job.publishedAt) || null,
          employmentType: text(job.employmentType).replace(/_/g, " ") || null,
          salary: ashbySalary(job.compensation),
        };
      }),
    };
  },
};

const SR_PAGE_LIMIT = 100;
const SR_MAX_PAGES = 10;
/** Asked one country at a time: some employers list thousands of jobs worldwide. */
const SR_COUNTRIES = ["in", "ae", "sa", "qa", "kw", "bh", "om"];
const SR_MAX_DETAILS = 120;

const smartrecruiters: JobProvider = {
  complete: true,
  async fetchJobs(source, deps, known) {
    const summaries: any[] = [];
    let requests = 0;
    for (const country of SR_COUNTRIES) for (let page = 0; page < SR_MAX_PAGES; page++) {
      const offset = page * SR_PAGE_LIMIT;
      const body: any = await fetchJson(
        `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(source.token)}/postings?country=${country}&limit=${SR_PAGE_LIMIT}&offset=${offset}`,
        {},
        deps
      );
      requests++;
      if (!Array.isArray(body?.content)) throw new SourceError("Unexpected SmartRecruiters response");
      const totalFound = typeof body.totalFound === "number" ? body.totalFound : body.content.length;
      summaries.push(...body.content);
      if (offset + body.content.length >= totalFound || body.content.length === 0) break;
    }

    // Checked again, so a service that ignores the country can't add jobs from elsewhere.
    const seen = new Set<string>();
    const held = summaries.filter((row: any) => {
      const loc = row?.location;
      if (seen.has(text(row?.id))) return false;
      seen.add(text(row?.id));
      return placeOf(`${text(loc?.city)} ${text(loc?.region)} ${text(loc?.fullLocation)}`, text(loc?.country));
    });
    // The newest ones, so a hotel chain doesn't fill the list.
    const taken = held.sort((a: any, b: any) => text(b.releasedDate).localeCompare(text(a.releasedDate))).slice(0, BIG_BOARD_JOBS);

    const jobs: RawJob[] = [];
    const kept: Array<{ externalId: string; closesAt: string | null }> = [];
    let detailsFetched = 0;
    let more = false;

    for (const row of taken) {
      const id = text(row.id);
      if (!id) continue;
      if (known?.(id)) {
        kept.push({ externalId: id, closesAt: null });
        continue;
      }
      if (detailsFetched >= SR_MAX_DETAILS) {
        more = true;
        continue;
      }
      detailsFetched++;
      let detail: any = null;
      try {
        detail = await fetchJson(
          `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(source.token)}/postings/${encodeURIComponent(id)}`,
          {},
          deps
        );
        requests++;
      } catch {
        // Keep listing summary if detail temporarily fails.
      }
      const loc = detail?.location ?? row.location ?? {};
      const location =
        text(loc.fullLocation) ||
        [text(loc.city), text(loc.region), text(loc.country).toUpperCase()].filter(Boolean).join(", ");
      const sections = detail?.jobAd?.sections;
      const descriptionHtml = sections
        ? [sections.companyDescription, sections.jobDescription, sections.qualifications, sections.additionalInformation]
            .filter(Boolean)
            .map((s: any) => `<h3>${text(s.title)}</h3>${text(s.text)}`)
            .join("")
        : "";
      jobs.push({
        externalId: id,
        title: text(detail?.name || row.name),
        company: source.company || text(detail?.company?.name || row.company?.name),
        location,
        country: text(loc.country) || null,
        remote: loc.remote === true,
        workplaceType: loc.remote === true ? "remote" : loc.hybrid === true ? "hybrid" : null,
        descriptionHtml,
        applyUrl: text(detail?.applyUrl) || `https://jobs.smartrecruiters.com/${encodeURIComponent(source.token)}/${encodeURIComponent(id)}`,
        postedAt: text(detail?.releasedDate || row.releasedDate) || null,
        employmentType: text(detail?.typeOfEmployment?.label || row.typeOfEmployment?.label) || null,
      });
    }

    return { jobs, requests, kept, more };
  },
};

/** Workable's public list for one company, with the full text of each job. */
const workable: JobProvider = {
  complete: true,
  async fetchJobs(source, deps) {
    const body: any = await fetchJson(
      `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(source.token)}?details=true`,
      {},
      deps
    );
    if (!Array.isArray(body?.jobs)) throw new SourceError("Unexpected Workable response");
    return {
      requests: 1,
      jobs: body.jobs.map((job: any): RawJob => {
        // A company can hide a job's place; then only the country is shown.
        const places = list(job.locations).filter((l: any) => l && l.hidden !== true);
        const india = places.filter((l: any) => text(l.countryCode).toUpperCase() === "IN");
        const named = (india.length ? india : places).map((l: any) => [text(l.city), text(l.region), text(l.country)].filter(Boolean).join(", "));
        return {
          externalId: text(job.shortcode),
          title: text(job.title),
          company: source.company || text(body.name),
          location: named.length ? named.join(" / ") : [text(job.city), text(job.state), text(job.country)].filter(Boolean).join(", "),
          country: india.length ? "IN" : text(job.country) || null,
          remote: job.telecommuting === true,
          descriptionHtml: text(job.description),
          applyUrl: text(job.url) || text(job.application_url),
          postedAt: text(job.published_on) || null,
          employmentType: text(job.employment_type) || null,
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
  return !!getConfigValue("RAPIDAPI_KEY");
}

const jsearch: JobProvider = {
  complete: false,
  async fetchJobs(source, deps) {
    const key = getConfigValue("RAPIDAPI_KEY");
    if (!key) throw new SourceError("JSearch is not configured (set RAPIDAPI_KEY in Admin → Config & Keys)");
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

export function isAdzunaConfigured(): boolean {
  return !!getConfigValue("ADZUNA_APP_ID") && !!getConfigValue("ADZUNA_APP_KEY");
}

/** Adzuna's India search. It returns a short description and a link back to Adzuna. */
const adzuna: JobProvider = {
  complete: false,
  async fetchJobs(source, deps) {
    if (!isAdzunaConfigured()) throw new SourceError("Adzuna is not configured (add its ID and key in Admin → Config & Keys)");
    const params = new URLSearchParams({
      app_id: getConfigValue("ADZUNA_APP_ID")!,
      app_key: getConfigValue("ADZUNA_APP_KEY")!,
      what: source.token,
      results_per_page: "50",
      max_days_old: "7",
      sort_by: "date",
    });
    const body: any = await fetchJson(`https://api.adzuna.com/v1/api/jobs/in/search/1?${params}`, {}, deps);
    if (!Array.isArray(body?.results)) throw new SourceError("Unexpected Adzuna response");
    return {
      requests: 1,
      jobs: body.results.map((job: any): RawJob => ({
        externalId: String(job.id ?? ""),
        title: text(job.title).replace(/<[^>]+>/g, ""),
        company: text(job.company?.display_name),
        location: text(job.location?.display_name),
        country: "IN",
        descriptionText: text(job.description),
        applyUrl: text(job.redirect_url),
        postedAt: text(job.created) || null,
        employmentType: text(job.contract_time).replace(/_/g, " ") || null,
        publisher: "Adzuna",
      })),
    };
  },
};

export function isJoobleConfigured(): boolean {
  return !!getConfigValue("JOOBLE_API_KEY");
}

/** Jooble's search. The key allows 100 requests a day and is part of the address. */
const jooble: JobProvider = {
  complete: false,
  async fetchJobs(source, deps) {
    const key = getConfigValue("JOOBLE_API_KEY");
    if (!key) throw new SourceError("Jooble is not configured (add its key in Admin → Config & Keys)");
    const body: any = await fetchJson(
      `https://jooble.org/api/${encodeURIComponent(key)}`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ keywords: source.token, location: "India" }) },
      deps
    );
    if (!Array.isArray(body?.jobs)) throw new SourceError("Unexpected Jooble response");
    return {
      requests: 1,
      jobs: body.jobs.map((job: any): RawJob => ({
        externalId: String(job.id ?? ""),
        title: text(job.title).replace(/<[^>]+>/g, ""),
        company: text(job.company),
        location: text(job.location),
        country: "IN",
        descriptionHtml: text(job.snippet),
        applyUrl: text(job.link),
        postedAt: text(job.updated) || null,
        employmentType: text(job.type) || null,
        salary: text(job.salary) || null,
        publisher: "Jooble",
      })),
    };
  },
};

export const PROVIDERS: Record<JobSourceType, JobProvider> = {
  greenhouse,
  lever,
  ashby,
  smartrecruiters,
  successfactors,
  phenom,
  workable,
  jsearch,
  adzuna,
  jooble,
  technopark,
  infopark,
};
