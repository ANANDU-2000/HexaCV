import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { fastUrl, isPortal, NOT_KEPT, worthKeeping } from "@shared/fastApply";
import { getApplication, jobApplicationId, patchApplication } from "./applications/store";
import { getPerson } from "./cloudApply/service";
import { createResume, syncUser } from "./db";
import { getPass, setPass } from "./billing/plans";
import { fastDone, fastKit, fastToday } from "./fastApply/service";
import { clearIndexCache, writeIndex, type IndexEntry } from "./jobs/jobIndex";
import { getProfile, saveProfile } from "./jobs/profile";
import { getStore, resetStoreForTests } from "./store";

const USER = "user-1";
const posted = () => new Date(Date.now() - 86_400_000).toISOString();
const entry = (n: string, over: Partial<IndexEntry> = {}): IndexEntry => ({
  id: n.repeat(32), title: "React Developer", company: `Company ${n}`, location: "Kochi", cities: ["Kochi"], workMode: "onsite", level: "entry",
  minYears: 0, isTech: true, skills: ["React"], employmentType: null, salary: null, postedAt: posted(), source: "lever", publisher: null,
  applyUrl: `https://jobs.lever.co/company/${n}`, applyEmail: null, firstSeenAt: posted(), lastSeenAt: posted(), sourceId: "s", dedupeKey: n,
  contentHash: n, hidden: false, ...over,
});
const list = async (rows: IndexEntry[]) => {
  await writeIndex(rows);
  for (const row of rows) await getStore().set("jobs", row.id, { ...row, description: "React role.", status: "open" });
};
const cv = (name: string, email: string) => JSON.stringify({ sections: [
  { id: "h", type: "header", content: { header: { name, email, phone: "+91 90000 00000", location: "Kochi, India", links: [] } } },
  { id: "s", type: "summary", content: { summary: "React developer." } },
] });

beforeEach(async () => {
  resetStoreForTests();
  clearIndexCache();
  await syncUser({ id: USER, email: "asha@mail.in", name: "Asha", loginMethod: "password" } as Parameters<typeof syncUser>[0]);
  await createResume({ id: "cv", userId: USER, title: "CV", templateId: "classic", content: cv("Asha Rao", "asha@mail.in"), jobDescriptionId: null });
  const { updatedAt: _, ...profile } = await getProfile(USER);
  await saveProfile(USER, { ...profile, targetRoles: ["React Developer"], skills: ["React"], cities: ["Kochi"], yearsExperience: 0 });
});

describe("the list for the extension", () => {
  it("holds company forms only: no email jobs, no job portals", async () => {
    await list([entry("a"), entry("b", { applyEmail: "jobs@b.in" }), entry("c", { applyUrl: "https://www.naukri.com/job/1" }), entry("d", { applyUrl: "https://careers.d.in/job/1" })]);
    const kit = (await fastKit(USER))!;
    expect(kit.jobs.map(j => j.url).sort()).toEqual(["https://careers.d.in/job/1", "https://jobs.lever.co/company/a/apply"]);
    expect(kit.profile).toMatchObject({ fullName: "Asha Rao", email: "asha@mail.in" });
    for (const job of kit.jobs) expect(Buffer.from(kit.cvs[job.cv].base64, "base64").subarray(0, 4).toString()).toBe("%PDF");
    expect(kit.cvs[kit.jobs[0].cv].name).toBe("Asha-Rao-CV.pdf");
  });

  it("is not made from the sample CV", async () => {
    await getStore().delete("resumes", "cv");
    await createResume({ id: "demo", userId: USER, title: "CV", templateId: "classic", content: cv("Demo Candidate", "demo@example.com"), jobDescriptionId: null });
    await list([entry("a")]);
    expect(await fastKit(USER)).toBeNull();
  });
});

describe("today's limit", () => {
  it("lists only what the plan still allows today, and uses no Hexa send", async () => {
    await list(["a", "b", "c", "d", "e", "f", "1"].map(n => entry(n)));
    expect(await fastToday(USER)).toEqual({ ready: 5, fits: 7, perDay: 5 });
    await fastDone(USER, "a".repeat(32), []);
    await fastDone(USER, "a".repeat(32), []);
    expect(await fastToday(USER)).toEqual({ ready: 4, fits: 6, perDay: 5 });
    expect((await fastKit(USER))!.jobs).toHaveLength(4);
    expect((await getPerson(USER)).freeUsed).toBe(0);
    await setPass(USER, "starter");
    expect(await fastToday(USER)).toEqual({ ready: 6, fits: 6, perDay: 20 });
    expect((await getPass(USER))!.sent ?? 0).toBe(0);
  });
});

describe("what was submitted", () => {
  it("is written down once, and a later status stays", async () => {
    await list([entry("a")]);
    await fastDone(USER, "a".repeat(32), [{ label: "Do you have a bike?", value: "Yes" }, { label: "Why do you want to join?", value: "Because" }]);
    const id = jobApplicationId(USER, "a".repeat(32));
    const first = await getApplication(USER, id);
    expect(first.status).toBe("applied");
    expect((await getPerson(USER)).answers.map(a => a.label)).toEqual(["Do you have a bike?"]);
    expect((await fastKit(USER))!.jobs).toEqual([]);

    await patchApplication(USER, id, () => ({ status: "interview" }));
    await fastDone(USER, "a".repeat(32), []);
    expect(await getApplication(USER, id)).toMatchObject({ status: "interview", appliedAt: first.appliedAt });
  });

  it("keeps only answers that are right elsewhere and not private", () => {
    const keep = (label: string) => worthKeeping({ label, value: "Yes" }, "Acme Labs");
    expect(keep("Do you have a driving licence?")).toBe(true);
    for (const label of ["Have you applied to Acme before?", "Why this role?", "Gender", "Aadhaar number", "I agree to the terms", "Do you know anyone here?", "Date of birth"]) expect(keep(label), label).toBe(false);
  });
});

describe("what the extension keeps", () => {
  it("leaves private answers out before anything is stored or sent", async () => {
    const stored: Record<string, any> = {};
    const session: Record<string, any> = {
      line: { jobs: [{ id: "1", company: "Acme Labs", url: "https://acme.in/1" }], at: 0, done: 0, tabId: null, started: true, over: false, saved: [], notKept: NOT_KEPT.source },
    };
    const area = (at: Record<string, any>) => ({ get: async (k: string) => ({ [k]: at[k] }), set: async (v: object) => void Object.assign(at, v) });
    const event = { addListener: () => {} };
    const chrome = {
      storage: { session: area(session), local: area(stored) },
      runtime: { id: "x", getURL: (p: string) => p, getManifest: () => ({ content_scripts: [{ matches: [] }] }), onMessage: event },
      tabs: { query: async () => [], create: async () => ({ id: 1 }), onUpdated: event },
    };
    const text = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
    const { move, load } = new Function("chrome", `${text}; return { move, load };`)(chrome);
    await move(await load(), 0, true, [
      { label: "Do you have a bike?", value: "Yes" },
      { label: "Gender", value: "Woman" },
      { label: "Have you worked at Acme?", value: "No" },
    ]);
    expect(stored.submitted).toEqual([{ id: "1", answers: [{ label: "Do you have a bike?", value: "Yes" }] }]);
  });
});

describe("where the extension may work", () => {
  it("never on a job portal, and only on secure pages", () => {
    for (const host of ["www.linkedin.com", "in.linkedin.com", "www.naukri.com", "in.indeed.com"]) expect(isPortal(host), host).toBe(true);
    expect(isPortal("careers.notlinkedin.com")).toBe(false);
    expect(fastUrl("http://careers.acme.in/1")).toBeNull();
    expect(fastUrl("https://www.linkedin.com/jobs/view/1")).toBeNull();
  });

  it("knows Deloitte's form site, and not a lookalike", () => {
    const text = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
    const [, body, flags] = /const FORM_SITES = \/(.+)\/(\w*);/.exec(text)!;
    const sites = new RegExp(body, flags);
    for (const host of ["career44.sapsf.com", "career5.successfactors.eu", "jobs.lever.co"]) expect(sites.test(host), host).toBe(true);
    for (const host of ["notsapsf.com", "sapsf.com.evil.in"]) expect(sites.test(host), host).toBe(false);
  });

  it("uses the same portal list in the extension, and has no way to submit", () => {
    const read = (name: string) => readFileSync(new URL(`../extension/${name}`, import.meta.url), "utf8");
    const rule = (text: string) => /const PORTALS = (.+);/.exec(text)![1];
    expect(rule(read("background.js"))).toBe(rule(readFileSync(new URL("../shared/fastApply.ts", import.meta.url), "utf8")));
    expect(rule(read("popup.js"))).toBe(rule(read("background.js")));
    expect(read("fast.js")).not.toMatch(/markSubmit|requestSubmit|\.submit\(/);
    // Asked for once, by the person, not taken at install.
    expect(JSON.parse(read("manifest.json"))).toMatchObject({ optional_host_permissions: ["https://*/*"] });
    expect(JSON.parse(read("manifest.json")).host_permissions).toBeUndefined();
  });
});
