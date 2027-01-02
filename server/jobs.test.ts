import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { matchJob } from "@shared/matching";
import { EMPTY_PROFILE, type CareerProfile } from "@shared/jobs";
import { canonicalSkill, extractSkills } from "@shared/skills";
import type { TrpcContext } from "./_core/context";
import { freshSession } from "./testing/session";
import { getStore, resetStoreForTests } from "./store";
import { fetchJson } from "./jobs/http";
import { runIngestion } from "./jobs/ingest";
import { clearIndexCache, readIndex } from "./jobs/jobIndex";
import { htmlToText, isInIndia, levelOf, minYearsOf, safeApplyUrl } from "./jobs/normalize";
import { getJob, searchJobs } from "./jobs/search";
import { listSources, saveSource, searchRequestsThisMonth } from "./jobs/sources";
import { appRouter } from "./routers";

type Posting = Record<string, unknown>;

const posting = (id: number, over: Posting = {}): Posting => ({
  id,
  title: "Software Engineer I",
  location: { name: "Bengaluru, India" },
  content: "&lt;p&gt;We need React, Node.js and SQL. 1+ years of experience.&lt;/p&gt;",
  absolute_url: `https://boards.greenhouse.io/acme/jobs/${id}`,
  first_published: "2026-12-20T00:00:00Z",
  ...over,
});

const reply = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

/** Only the "acme" board and search sources are on, so tests control every job. */
async function onlySources(...wanted: Array<{ type: "greenhouse" | "jsearch" | "workable"; token: string; company: string }>) {
  for (const source of await listSources()) await saveSource({ ...source, enabled: false });
  for (const source of wanted) {
    await saveSource({
      id: `${source.type}-${source.token}`,
      ...source,
      enabled: true,
      lastRunAt: null,
      lastStatus: null,
      lastError: null,
      jobCount: 0,
    });
  }
}

const board = { type: "greenhouse" as const, token: "acme", company: "Acme" };
const serving = (jobs: Posting[]) => ({ fetch: vi.fn(async () => reply({ jobs })) as unknown as typeof fetch });

const profile = (over: Partial<CareerProfile> = {}): CareerProfile => ({ ...EMPTY_PROFILE, ...over });

beforeEach(() => {
  resetStoreForTests();
  clearIndexCache();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Workable's speed limit", () => {
  it("reads three boards a run and the others on the next ones", async () => {
    await onlySources(...["a", "b", "c", "d", "e"].map(token => ({ type: "workable" as const, token, company: token })));
    const read: string[] = [];
    const deps = {
      fetch: vi.fn(async (url: unknown) => {
        read.push(/accounts\/(\w+)/.exec(String(url))![1]);
        return reply({ jobs: [] });
      }) as unknown as typeof fetch,
    };
    await runIngestion({ deps, now: new Date("2027-01-01T10:00:00Z") });
    expect(read).toHaveLength(3);
    await runIngestion({ deps, now: new Date("2027-01-01T11:00:00Z") });
    expect([...read].sort()).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("reading listings", () => {
  it("names only the skills that are actually there", () => {
    expect(extractSkills("JavaScript and react.js, k8s")).toEqual(["JavaScript", "React", "Kubernetes"]);
    expect(extractSkills("You will excel at teamwork and react quickly to go further")).toEqual([]);
    expect(extractSkills("C++, C# and .NET")).toEqual(["C++", "C#", ".NET"]);
    expect(canonicalSkill("postgres")).toBe("PostgreSQL");
    expect(canonicalSkill("Underwater welding")).toBe("Underwater welding");
  });

  it("keeps India listings only", () => {
    expect(isInIndia("Gurgaon")).toBe(true);
    expect(isInIndia("Remote - India")).toBe(true);
    expect(isInIndia("Indianapolis, Indiana")).toBe(false);
    expect(isInIndia("Remote")).toBe(false);
  });

  it("reads experience and level without guessing", () => {
    expect(minYearsOf("3-5 years of experience in Java")).toBe(3);
    expect(minYearsOf("5+ years experience, or 2 years of experience with a degree")).toBe(2);
    expect(minYearsOf("Over 20 years of building trust with customers")).toBeNull();
    expect(minYearsOf("Freshers are welcome")).toBe(0);
    // Taken from real listings that were once read as stating nothing, or far too little.
    expect(minYearsOf("MBA (Finance) with 3–6 years in FP&A or business finance")).toBe(3);
    expect(minYearsOf("8+ years in DevOps, SRE, or Platform engineering roles")).toBe(8);
    expect(minYearsOf("6+ years in performance marketing")).toBe(6);
    expect(minYearsOf("• Overall 10+ years of manual testing\n• 2+ years of experience with Zuora")).toBe(10);
    expect(minYearsOf("8 to 10 years Exp, Chartered Accountant\n5 years of experience in a team")).toBe(8);
    expect(minYearsOf("1+ years of experience. 5+ years preferred.")).toBe(1);
    expect(minYearsOf("For 10+ years we have served customers")).toBeNull();
    expect(minYearsOf("We were founded 5 years ago")).toBeNull();
    expect(minYearsOf("You must be 18+ years of age")).toBeNull();
    expect(minYearsOf("Oracle APEX Developer:Required Experience 6+ years\nRole purpose")).toBe(6);
    expect(minYearsOf("Consultant: Required Experience : 7-to 10 Years")).toBe(7);
    expect(minYearsOf("• 1-2 years of operations experience with processing")).toBe(1);
    expect(minYearsOf("25+ years of trust and excellence")).toBeNull();
    expect(levelOf("Software Engineer II")).toBe("mid");
    expect(levelOf("SDE-1")).toBe("entry");
    expect(levelOf("Site Reliability Engineer- II")).toBe("mid");
    expect(levelOf("Support Engineer I/II")).toBe("unknown");
    expect(levelOf("Senior Associate")).toBe("senior");
  });

  it("turns escaped HTML into plain text and drops scripts", () => {
    expect(htmlToText("&lt;ul&gt;&lt;li&gt;Ship &amp;amp; learn&lt;/li&gt;&lt;/ul&gt;&lt;script&gt;alert(1)&lt;/script&gt;")).toBe("• Ship & learn");
  });

  it("accepts only public https apply links", () => {
    expect(safeApplyUrl("https://jobs.lever.co/acme/1")).toBe("https://jobs.lever.co/acme/1");
    for (const bad of ["http://acme.com", "javascript:alert(1)", "https://localhost/x", "https://10.0.0.1/", "https://a:b@acme.com"]) {
      expect(safeApplyUrl(bad)).toBeNull();
    }
  });
});

describe("fetching", () => {
  it("retries rate limits but not missing boards", async () => {
    const sleep = vi.fn(async () => {});
    const busy = vi.fn().mockResolvedValueOnce(reply({}, 429)).mockResolvedValue(reply({ ok: 1 }));
    await expect(fetchJson("https://x.test", {}, { fetch: busy, sleep })).resolves.toEqual({ ok: 1 });
    expect(busy).toHaveBeenCalledTimes(2);

    const missing = vi.fn().mockResolvedValue(reply({}, 404));
    await expect(fetchJson("https://x.test", {}, { fetch: missing, sleep })).rejects.toThrow("404");
    expect(missing).toHaveBeenCalledTimes(1);
  });
});

describe("refreshing jobs", () => {
  it("adds jobs, then closes the ones a board stops listing", async () => {
    await onlySources(board);
    const first = await runIngestion({ force: true, deps: serving([posting(1), posting(2, { title: "Data Analyst" })]) });
    expect(first).toMatchObject({ added: 2, open: 2, closed: 0 });
    const [kept, gone] = (await readIndex()).entries.sort((a, b) => a.title.localeCompare(b.title)).reverse();

    const second = await runIngestion({ force: true, deps: serving([posting(1)]) });
    expect(second).toMatchObject({ added: 0, open: 1, closed: 1 });
    expect((await getJob(kept.id))?.status).toBe("open");
    expect((await getJob(gone.id))?.status).toBe("closed");
  });

  it("keeps jobs when a source fails or suddenly returns nothing", async () => {
    await onlySources(board);
    await runIngestion({ force: true, deps: serving(Array.from({ length: 6 }, (_, i) => posting(i + 1))) });

    const failed = await runIngestion({
      force: true,
      deps: { fetch: vi.fn(async () => reply({}, 500)) as unknown as typeof fetch, sleep: async () => {} },
    });
    expect(failed).toMatchObject({ failed: 1, closed: 0, open: 6 });

    const before = (await listSources()).find(s => s.id === "greenhouse-acme")?.lastOkAt;
    expect(before).toBeTruthy();
    expect(await runIngestion({ force: true, deps: serving([]) })).toMatchObject({ closed: 0, open: 6 });
    const source = (await listSources()).find(s => s.id === "greenhouse-acme");
    expect(source?.lastStatus).toBe("empty");
    // Neither the failure nor the empty answer counts as bringing jobs.
    expect(source?.lastOkAt).toBe(before);
  });

  it("waits for the schedule unless forced", async () => {
    await onlySources(board);
    const now = new Date("2026-12-26T00:00:00Z");
    await runIngestion({ now, deps: serving([posting(1)]) });
    const soon = new Date(now.getTime() + 3_600_000);
    expect(await runIngestion({ now: soon, deps: serving([]) })).toMatchObject({ ran: 0, open: 1 });
  });

  it("removes a switched-off source's jobs", async () => {
    await onlySources(board);
    await runIngestion({ force: true, deps: serving([posting(1)]) });
    await onlySources();
    expect(await runIngestion({ force: true, deps: serving([]) })).toMatchObject({ closed: 1, open: 0 });
  });

  it("skips JSearch without a key, and otherwise counts requests and hides copies", async () => {
    const search = { type: "jsearch" as const, token: "developer jobs in India", company: "" };
    await onlySources(board, search);
    vi.stubEnv("RAPIDAPI_KEY", "");
    const without = serving([posting(1)]);
    await runIngestion({ force: true, deps: without });
    expect(without.fetch).toHaveBeenCalledTimes(1);

    vi.stubEnv("RAPIDAPI_KEY", "test-key");
    const startup = serving([posting(1)]);
    await runIngestion({ force: true, boardsOnly: true, deps: startup });
    expect(startup.fetch).toHaveBeenCalledTimes(1);
    const both = vi.fn(async (url: string) =>
      url.includes("greenhouse")
        ? reply({ jobs: [posting(1)] })
        : url.includes("search-v2")
          ? reply({}, 404)
          : reply({
              data: [
                {
                  job_id: "a1",
                  job_title: "Software Engineer I",
                  employer_name: "Acme",
                  job_city: "Bangalore",
                  job_country: "IN",
                  job_apply_link: "https://example.com/apply",
                  job_publisher: "Example Jobs",
                },
              ],
            })
    );
    await runIngestion({ force: true, deps: { fetch: both as unknown as typeof fetch } });

    expect(await searchRequestsThisMonth()).toBe(2);
    const { entries } = await readIndex();
    expect(entries).toHaveLength(2);
    expect((await searchJobs({}, null)).items.map(i => i.job.source)).toEqual(["greenhouse"]);
  });
});

describe("search and matching", () => {
  it("filters for early career tech roles and ranks by fit", async () => {
    await onlySources(board);
    await runIngestion({
      force: true,
      deps: serving([
        posting(1),
        posting(2, { title: "Senior Software Engineer" }),
        posting(3, { title: "Sales Associate" }),
        posting(4, { title: "Python Developer", location: { name: "Pune" }, content: "Python and Django", first_published: "2026-12-01T00:00:00Z" }),
      ]),
    });
    const early = await searchJobs({ earlyCareer: true, techOnly: true }, null);
    expect(early.items.map(i => i.job.title)).toEqual(["Software Engineer I", "Python Developer"]);
    expect(early.items[0].match).toBeNull();

    const ranked = await searchJobs(
      { earlyCareer: true, techOnly: true, sort: "match" },
      profile({ skills: ["python", "django"], cities: ["Pune"] })
    );
    expect(ranked.items[0].job.title).toBe("Python Developer");
    expect((await searchJobs({ q: "django" }, null)).total).toBe(1);

    // Suggestions come from the person's own field, tech or not.
    const suggested = async (over: Parameters<typeof profile>[0]) =>
      (await searchJobs({ suggested: true, sort: "match" }, profile({ yearsExperience: 0, ...over }))).items.map(i => i.job.title);
    expect(await suggested({ skills: [], targetRoles: ["Sales Associate"] })).toEqual(["Sales Associate"]);
    expect(await suggested({ skills: ["python", "django"], targetRoles: ["Python Developer"] })).toContain("Python Developer");
    expect(await suggested({ skills: [], targetRoles: ["Software Engineer"] })).not.toContain("Senior Software Engineer");
    expect(await suggested({ skills: [], targetRoles: ["Accountant"] })).toEqual([]);
  });

  it("separates eligibility from skills and says when it can't tell", () => {
    const job = {
      cities: ["Pune"],
      workMode: "unknown" as const,
      minYears: 3,
      skills: ["React", "SQL"],
    } as Parameters<typeof matchJob>[0];
    const match = matchJob(job, profile({ skills: ["reactjs"], cities: ["Pune"], yearsExperience: 1 }));
    expect(match.matched).toEqual(["React"]);
    expect(match.missing).toEqual(["SQL"]);
    expect(match.checks.map(c => c.status)).toEqual(["meets", "unknown", "differs"]);
  });
});

describe("job routes", () => {
  const context = (user: { id: string; role: "user" | "admin" } | null) =>
    ({ user: user ? { ...user, name: "T", email: "t@example.test" } : null, session: freshSession(), req: {}, res: {} }) as unknown as TrpcContext;

  it("lets guests search but not save, and keeps profiles and saved jobs per person", async () => {
    await onlySources(board);
    await runIngestion({ force: true, deps: serving([posting(1)]) });
    const guest = appRouter.createCaller(context(null));
    const [{ job }] = (await guest.jobs.search({})).items;
    await expect(guest.jobs.save({ id: job.id })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(guest.profile.get()).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    const me = appRouter.createCaller(context({ id: "me", role: "user" }));
    await me.profile.save({
      headline: "",
      skills: ["reactjs", "React"],
      yearsExperience: 1,
      cities: ["Bengaluru"],
      workModes: [],
      targetRoles: [],
    });
    expect((await me.profile.get()).skills).toEqual(["React"]);
    await me.jobs.save({ id: job.id });
    expect(await me.jobs.saved()).toMatchObject([{ jobId: job.id, open: true }]);
    expect((await me.jobs.get({ id: job.id })).match?.matched).toEqual(["React"]);

    const other = appRouter.createCaller(context({ id: "other", role: "user" }));
    expect(await other.jobs.saved()).toEqual([]);
    expect((await other.profile.get()).skills).toEqual([]);
  });

  it("keeps job source controls to admins", async () => {
    const user = appRouter.createCaller(context({ id: "me", role: "user" }));
    await expect(user.jobSources.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    const admin = appRouter.createCaller(context({ id: "boss", role: "admin" }));
    expect((await admin.jobSources.list()).sources.length).toBeGreaterThan(20);
    await expect(
      admin.jobSources.add({ type: "greenhouse", token: "../evil", company: "X" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("a refresh that is cut short", () => {
  it("does not mark a source read when its jobs were not saved", async () => {
    await onlySources(board);
    const store = getStore();
    const set = store.set.bind(store);
    vi.spyOn(store, "set").mockImplementation(async (collection, id, data) => {
      if (collection === "jobs") throw new Error("stopped");
      return set(collection, id, data);
    });
    await expect(runIngestion({ force: true, deps: serving([posting(1)]) })).rejects.toThrow("stopped");
    vi.restoreAllMocks();
    expect((await listSources()).find(s => s.id === "greenhouse-acme")?.lastRunAt).toBeNull();
  });

  it("leaves the remaining sources due once its time is used", async () => {
    await onlySources(board, { type: "greenhouse", token: "globex", company: "Globex" });
    const result = await runIngestion({ force: true, budgetMs: 0, deps: serving([posting(1)]) });
    expect(result?.ran).toBe(1);
    expect((await listSources()).filter(s => s.enabled && !s.lastRunAt)).toHaveLength(1);
  });
});

describe("adding the newest company boards", () => {
  beforeEach(() => resetStoreForTests());

  it.each([
    ["a list that never had them", { m5: false }],
    ["a list that was marked as done without them", { m5: true }],
  ])("saves them once for %s", async (_name, mark) => {
    await listSources();
    const store = getStore();
    for (const s of (await listSources()).filter(x => x.type === "workable")) await store.delete("jobSources", s.id);
    await store.set("config", "jobSeeds", { parks: true, m2: true, adzuna: true, m3: true, jooble: true, m4: true, ...mark });

    expect((await listSources()).some(s => s.type === "workable")).toBe(true);
    // Read again: they must come from what was saved, and a removed one must stay removed.
    const saved = (await listSources()).filter(s => s.type === "workable");
    expect(saved.length).toBeGreaterThan(5);
    await store.delete("jobSources", saved[0].id);
    expect((await listSources()).some(s => s.id === saved[0].id)).toBe(false);
  });
});
