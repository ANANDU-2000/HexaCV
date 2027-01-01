/** Large career sites, Gulf jobs, the company list and the questions forms ask, on made-up pages. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { companyId, LINK_ONLY } from "@shared/companies";
import { jobFromSlug, jobPage, pageData, searchRows, sitemapJobs } from "./jobs/bigBoards";
import { companiesOf, shortName } from "./jobs/companies";
import { checkForms, listForms, readForm } from "./jobs/formQuestions";
import { runIngestion } from "./jobs/ingest";
import { readIndex, type IndexEntry } from "./jobs/jobIndex";
import { normalizeJob, placeOf } from "./jobs/normalize";
import { PROVIDERS } from "./jobs/providers";
import { searchJobs } from "./jobs/search";
import { listSources, saveSource } from "./jobs/sources";
import { appRouter } from "./routers";
import { resetStoreForTests } from "./store";
import type { TrpcContext } from "./_core/context";

const page = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => String(body) }) as Response;
const web = (pages: Record<string, unknown>) => ({
  sleep: async () => {},
  fetch: vi.fn(async (url: string) => {
    const key = Object.keys(pages).find(k => String(url).includes(k));
    return key ? page(pages[key]) : page("", 404);
  }) as unknown as typeof fetch,
});

const row = (id: number, title: string, place: string) => `<tr class="data-row"><td><a href="/job/x/${id}/" class="jobTitle-link">${title}</a></td>
<td headers="hdrLocation"><span class="jobLocation">${place}</span></td><td><span class="jobDate visible">1 Jan 2027</span></td></tr>`;
const loc = (slug: string, id: number) => `<url><loc>https://careers.acme.com/job/${slug}/${id}/</loc></url>`;
const entry = (over: Partial<IndexEntry>): IndexEntry => ({
  id: "1", title: "Developer", company: "Acme", location: "Kochi, India", cities: ["Kochi"], workMode: "onsite", level: "junior", minYears: null, skills: [], isTech: true,
  source: "greenhouse", sourceId: "greenhouse-acme", applyUrl: "https://careers.acme.com/1", applyEmail: null, hidden: false, dedupeKey: "a", contentHash: "a", ...over,
}) as IndexEntry;

beforeEach(() => resetStoreForTests());

describe("where a job is", () => {
  it.each([
    ["Dubai, United Arab Emirates", null, "UAE"], ["Riyadh", "SA", "Saudi Arabia"], ["Doha, Qatar", null, "Qatar"], ["Kochi, Kerala", null, "India"],
    ["Bengaluru", "IN", "India"], ["London, UK", null, null], ["Berlin", "DE", null], ["Dubai, Texas", "US", null],
  ])("%s (%s) is %s", (location, country, place) => expect(placeOf(location, country)).toBe(place));
});

describe("career sites of very large employers", () => {
  it("reads the sitemap, newest first, and the search page", () => {
    expect(sitemapJobs(loc("A", 5) + loc("B", 9)).map(j => j.externalId)).toEqual(["9", "5"]);
    expect(searchRows("<table>" + row(7, "Tax &amp; Audit Associate", "Kochi, KL, IN, 682001"), "https://careers.acme.com")).toEqual([
      { externalId: "7", url: "https://careers.acme.com/job/x/7/", title: "Tax & Audit Associate", location: "Kochi, KL, IN, 682001", country: "IN", postedAt: "1 Jan 2027" },
    ]);
  });

  it("takes a title and city from a link only when it says India", () => {
    expect(jobFromSlug("Bengaluru-DEVELOPER-L4-IND-560035")).toEqual({ title: "DEVELOPER L4", location: "Bengaluru, India" });
    expect(jobFromSlug("London-DEVELOPER-GBR")).toBeNull();
    expect(jobFromSlug("%E0%A4%A")).toBeNull();
  });

  it("reads a whole description with elements inside it", () => {
    expect(jobPage(`<span itemprop="title">Dev</span><div itemprop="description"><div>One</div><p>Two</p></div><div>Menu</div>`)).toMatchObject({ title: "Dev", description: expect.stringMatching(/One[\s\S]*Two/) });
    expect(jobPage(`<div itemprop="description"><div>One</div></div><div>Menu</div>`).description).not.toContain("Menu");
    expect(pageData("<html>changed</html>")).toBeNull();
  });

  it("opens only new jobs, keeps known ones and drops what closed", async () => {
    const deps = web({
      "sitemap.xml": loc("A", 1) + loc("B", 2) + loc("C", 3),
      "/search/": "<table>" + row(1, "Known", "Kochi, KL, IN") + row(2, "New", "Pune, MH, IN") + row(4, "Closed", "Pune, MH, IN"),
      "/job/x/2/": `<div itemprop="description">Build things with React</div>`,
    });
    const got = await PROVIDERS.successfactors.fetchJobs({ token: "careers.acme.com", company: "Acme" } as never, deps, id => id === "1" || id === "9");
    expect(got.jobs).toMatchObject([{ externalId: "2", title: "New", country: "IN", descriptionText: "Build things with React" }]);
    expect(got.kept).toEqual([{ externalId: "1", closesAt: null }]);
  });

  it("says so when a site has changed, so no job is closed by mistake", async () => {
    await expect(PROVIDERS.successfactors.fetchJobs({ token: "careers.acme.com", company: "Acme" } as never, web({ "sitemap.xml": "<html>" }))).rejects.toThrow("could not be read");
    await expect(PROVIDERS.phenom.fetchJobs({ token: "careers.acme.com/global/en", company: "Acme" } as never, web({ "sitemap.xml": "/job/1", "search-results": "<html>" }))).rejects.toThrow("Unexpected answer");
  });
});

it("leaves large sites to the hourly refresh when a run is short", async () => {
  for (const s of await listSources()) await saveSource({ ...s, enabled: s.type === "successfactors" });
  const deps = web({});
  expect((await runIngestion({ deps, force: true, budgetMs: 50_000 }))!.ran).toBe(0);
  expect(deps.fetch).not.toHaveBeenCalled();
  expect((await runIngestion({ deps }))!.ran).toBe(4);
});

describe("jobs in the Gulf", () => {
  const raw = (over: object) => ({ externalId: "1", title: "Developer", company: "Careem", location: "Dubai", applyUrl: "https://careem.com/1", descriptionText: "React", ...over });

  it("keeps the country, and drops other countries", () => {
    expect(normalizeJob("greenhouse", "s", raw({}))).toMatchObject({ country: "UAE", location: "Dubai" });
    expect(normalizeJob("greenhouse", "s", raw({ location: "Pune, India" }))).not.toHaveProperty("country");
    expect(normalizeJob("greenhouse", "s", raw({ location: "Lisbon" }))).toBeNull();
  });

  it("shows them only when the Gulf is asked for", async () => {
    for (const s of await listSources()) await saveSource({ ...s, enabled: s.id === "greenhouse-careem" });
    const job = (id: number, name: string) => ({ id, title: "Developer", location: { name }, content: "React", absolute_url: `https://boards.greenhouse.io/careem/jobs/${id}`, first_published: "2026-12-20" });
    await runIngestion({ deps: web({ careem: { jobs: [job(1, "Dubai, UAE"), job(2, "Pune, India"), job(3, "Karachi")] } }) });
    expect((await readIndex()).entries).toHaveLength(2);
    expect((await searchJobs({}, null)).items.map(i => i.job.location)).toEqual(["Pune, India"]);
    expect((await searchJobs({ place: "gulf" }, null)).items.map(i => i.job.country)).toEqual(["UAE"]);
  });
});

describe("the company list", () => {
  it("counts each company once, Kerala first, India and the Gulf apart", () => {
    const rows = companiesOf([
      entry({ id: "1", company: "Big", cities: ["Pune"], location: "Pune" }), entry({ id: "2", company: "Big", country: "UAE", cities: [], location: "Dubai" }),
      entry({ id: "3", company: "Park Labs Pvt. Ltd." }), entry({ id: "4", company: "Park Labs" }),
      entry({ id: "5", company: "Hidden", hidden: true }), entry({ id: "6", company: "Found", source: "adzuna" }),
    ], true);
    expect(rows.map(r => [r.name.slice(0, 9), r.region, r.open])).toEqual([["Park Labs", "Kerala", 2], ["Big", "India", 1], ["Big", "Gulf", 1]]);
  });

  it("puts a national employer with one Kochi job under India", () => {
    const pune = { company: "Paytm", cities: ["Pune"], location: "Pune" } as Partial<IndexEntry>;
    expect(companiesOf([entry({ id: "1", company: "Paytm" }), entry({ id: "2", ...pune }), entry({ id: "3", ...pune })], true)[0].region).toBe("India");
  });

  it("says how an application reaches them, and never that Hexa fills forms while that is off", () => {
    const form = entry({ applyUrl: "https://boards.greenhouse.io/acme/jobs/1" });
    expect(companiesOf([form], true)[0].way).toBe("fills");
    expect(companiesOf([form], false)[0].way).toBe("finish");
    expect(companiesOf([entry({ applyEmail: "jobs@acme.com", emailBasis: "asked" } as Partial<IndexEntry>)], true)[0].way).toBe("emails");
    expect(companiesOf([entry({ applyEmail: "x@acme.com", emailBasis: "contact" })], true)[0].way).toBe("finish");
  });

  it("is open to everyone, and links only to secure pages", async () => {
    const guest = appRouter.createCaller({ user: null, req: {}, res: {} } as unknown as TrpcContext);
    expect((await guest.jobs.companies()).links).toHaveLength(LINK_ONLY.length);
    await expect(guest.jobSources.forms()).rejects.toThrow();
    for (const link of LINK_ONLY) expect(link.url).toMatch(/^https:\/\//);
    expect(companyId("Acme Labs (P) Ltd")).toBe(companyId("ACME Labs Private Limited"));
  });
});

it.each([["KOTT SOFTWARE PRIVATE LIMITED", "KOTT SOFTWARE"], ["2Base Technologies Pvt Ltd", "2Base Technologies"], ["Acme (P) Ltd.", "Acme"], ["Unlimited", "Unlimited"], ["Limited", "Limited"]])("%s is shown as %s", (name, shown) => expect(shortName(name)).toBe(shown));

describe("what forms ask", () => {
  const asks = (label: string, required = true) => ({ label, required });

  it("lists required questions nothing saved answers", () => {
    expect(readForm([asks("First Name"), asks("Resume/CV"), asks("What is your notice period?"), asks("Why do you want to join us?"), asks("Hobbies", false)], "Acme")).toEqual({ required: 2, missing: ["Why do you want to join us?"] });
  });

  it("reads one India job for each company, and not again within a week", async () => {
    const sources = (await listSources()).filter(s => s.id === "greenhouse-groww");
    const jobs = [entry({ sourceId: "greenhouse-groww", applyUrl: "https://groww.in/careers?gh_jid=77" })];
    const deps = web({ "/boards/groww/jobs/77": { questions: [asks("Why us?")] } });
    const now = new Date("2027-01-01T00:00:00Z");
    expect(await checkForms(sources, jobs, deps, now)).toBe(1);
    expect(await checkForms(sources, jobs, deps, now)).toBe(0);
    expect(await listForms()).toMatchObject([{ company: "Groww", required: 1, missing: ["Why us?"] }]);
  });
});
