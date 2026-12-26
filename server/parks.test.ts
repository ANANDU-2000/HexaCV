/** The two park readers and who a CV may go to, on made-up pages. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runIngestion } from "./jobs/ingest";
import { readIndex } from "./jobs/jobIndex";
import { infoparkDetail, infoparkList, parkDate, technoparkDetail } from "./jobs/parks";
import { listSources, saveSource } from "./jobs/sources";
import { applicationContact } from "./recipients";
import { isPublicAddress, officialHiringPage } from "./recipients/official";
import { resetStoreForTests } from "./store";

const card = (n: number, title: string, company: string, ends = "30-Jan-2027") => `
<div class="company-area job-area">
  <p class="comp-name mb-1" title="${title}">${title}</p>
  <p class="job-comp-name mb-0" title="${company}">${company}</p>
  <span class="text-truncate"> Infopark Thrissur (Koratty) </span>
  <span>Created Date: 25-Dec-2026</span><span>End Date: ${ends}</span>
  <!--<a href="https://infopark.in/company-jobs/details/7/${n}" class="job-apply">-->
  <a href="https://infopark.in/jobs/acme/job-${n}" class="job-apply">Apply Now</a>
</div>`;

const infoparkPage = (email: string) => `<nav>Careers info@infopark.in</nav>
<h3>Job Summary :</h3>
<div class="job-description"><p>Build React screens. 0-1 years of experience.</p></div>
<div class="job-description d-none"><p> &lt;p&gt;Build React screens.&lt;/p&gt; </p></div>
<p>If this opportunity aligns with your career goals, kindly share your
updated resume with us at
<b><a href="mailto:${email}">
${email}
</a></b></p>
<footer>info@infopark.in</footer>`;

const technoparkPage = (email: string, about = "We are hiring a React developer.") => `
<p>Contact Email</p><a href="mailto:${email}" class="x">${email}</a>
<section><h2 class="t">Brief Description</h2><div><p>${about}</p></div></section>
<section><h2 class="t">Preferred Skills</h2><div><p>React</p></div></section>`;

describe("reading the park pages", () => {
  it("reads a date the way each park writes it", () => {
    expect(parkDate("25-Dec-2026")).toBe("2026-12-25");
    expect(parkDate("1,Jan 2027")).toBe("2027-01-01");
    expect(parkDate("soon")).toBeNull();
  });

  it("reads Infopark's list and job page", () => {
    expect(infoparkList(card(1, "React Developer", "Acme Labs"))).toEqual([
      expect.objectContaining({ externalId: "7/1", title: "React Developer", company: "Acme Labs", closesAt: "2027-01-30", postedAt: "2026-12-25" }),
    ]);
    const text = infoparkDetail(infoparkPage("careers@acme.in"));
    expect(text).toContain("updated resume with us at careers@acme.in");
    expect(text).not.toContain("infopark.in");
    expect(text.match(/Build React screens/g)).toHaveLength(1);
  });

  it("reads Technopark's job page", () => {
    expect(technoparkDetail(technoparkPage("hr@acme.in"))).toEqual({
      description: "We are hiring a React developer.\n\nReact",
      email: "hr@acme.in",
    });
  });
});

describe("the address beside a listing", () => {
  const basis = (description: string, contact: string) => applicationContact(description, contact)?.basis ?? null;

  it("is used by itself when the listing asks for a CV", () => {
    expect(basis("Interested candidates can send their CV.", "hr@acme.in")).toBe("asked");
    expect(basis("Send your resume to jobs@acme.in", "ceo@acme.in")).toBe("asked");
    expect(applicationContact("Send your resume to jobs@acme.in", "ceo@acme.in")?.email).toBe("jobs@acme.in");
  });

  it("is not put off by a form named as a tool", () => {
    expect(basis("Skills: MS Office, Google Forms. Send your resume to hr@acme.in", "hr@acme.in")).toBe("asked");
  });

  it("waits for a yes when the listing only names it", () => {
    expect(basis("We are hiring.", "hr@acme.in")).toBe("contact");
    expect(basis("Upload your CV on our portal.", "hr@acme.in")).toBe("contact");
  });

  it.each([
    ["We are hiring.", "support@acme.in"],
    ["We are hiring.", "info@acme.in"],
    ["We are hiring.", "enquiry@acme.in"],
    ["Please do not email us; apply at the gate.", "hr@acme.in"],
    ["For accommodation requests write to access@acme.in", "access@acme.in"],
    ["Interested candidates please fill the Google Form: https://forms.gle/abc123", "hr@acme.in"],
    ["Applications will be accepted only through the Google Form link provided below. Share your resume with us at hr@acme.in", "hr@acme.in"],
    ["Apply only through our careers page. Send your CV to hr@acme.in", "hr@acme.in"],
  ])("is never used: %s %s", (description, contact) => {
    expect(basis(description, contact)).toBeNull();
  });
});

describe("the company's own hiring page", () => {
  beforeEach(() => resetStoreForTests());

  const site = (pages: Record<string, string>) =>
    vi.fn(async (url: string) => {
      const html = pages[url];
      return new Response(html ?? "", { status: html ? 200 : 404, headers: { "content-type": "text/html" } });
    }) as unknown as typeof fetch;
  const resolve = async () => ["93.184.216.34"];

  it("proves an address it asks for applications at, and remembers the answer", async () => {
    const fetch = site({
      "https://acme.in/": '<a href="/careers">Careers</a>',
      "https://acme.in/careers": '<p>Send your resume to <a href="mailto:hr@acme.in">our team</a></p>',
    });
    const first = await officialHiringPage("hr@acme.in", { fetch, resolve });
    expect(first.page?.url).toBe("https://acme.in/careers");
    const again = await officialHiringPage("hr@acme.in", { fetch: site({}), resolve });
    expect(again).toEqual({ page: first.page, fresh: false });
  });

  it("proves nothing from a footer address", async () => {
    const fetch = site({ "https://acme.in/": "<footer>Contact hr@acme.in</footer>" });
    expect((await officialHiringPage("hr@acme.in", { fetch, resolve })).page).toBeNull();
  });

  it("reads no mail provider, private network or other site", async () => {
    const fetch = site({ "https://acme.in/": "Send your CV to hr@acme.in" });
    expect((await officialHiringPage("hr@gmail.com", { fetch, resolve })).page).toBeNull();
    expect((await officialHiringPage("hr@acme.in", { fetch, resolve: async () => ["10.0.0.5"] })).page).toBeNull();
    expect(fetch).not.toHaveBeenCalled();

    const away = vi.fn(async () => new Response("", { status: 302, headers: { location: "https://evil.example/" } }));
    resetStoreForTests();
    expect((await officialHiringPage("hr@acme.in", { fetch: away as unknown as typeof fetch, resolve })).page).toBeNull();
    expect(away.mock.calls.every(([url]) => String(url).includes("acme.in"))).toBe(true);
  });

  it("knows which addresses are public", () => {
    expect(["127.0.0.1", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"].some(isPublicAddress)).toBe(false);
    expect(["93.184.216.34", "2606:2800:220:1::1"].every(isPublicAddress)).toBe(true);
  });
});

describe("refreshing from the parks", () => {
  let opened: string[] = [];
  let listed = [card(1, "React Developer", "Acme Labs"), card(2, "Tester", "Beta Soft")];

  const fetch = vi.fn(async (input: string) => {
    const url = String(input);
    if (url.includes("companies-job")) return new Response(listed.join(""));
    if (url.includes("paginated-jobs")) {
      const data = [{ id: 9, job_title: "Accounts Executive", posted_date: "2026-12-26", closing_date: "2027-01-10", is_walk_in: 1, company: { company: "Gamma" } }];
      return new Response(JSON.stringify({ data, last_page: 1 }));
    }
    opened.push(url);
    return new Response(url.includes("technopark") ? technoparkPage("hr@gamma.in", "Walk-in interview.") : infoparkPage("careers@acme.in"));
  }) as unknown as typeof globalThis.fetch;
  const run = () => runIngestion({ force: true, deps: { fetch, sleep: async () => {} } });

  beforeEach(async () => {
    resetStoreForTests();
    opened = [];
    listed = [card(1, "React Developer", "Acme Labs"), card(2, "Tester", "Beta Soft")];
    for (const source of await listSources()) {
      await saveSource({ ...source, enabled: source.type === "technopark" || source.type === "infopark" });
    }
  });

  it("adds both parks, opens each listing once and closes the ones that go", async () => {
    expect(await run()).toMatchObject({ added: 3, open: 3 });
    const jobs = (await readIndex()).entries;
    expect(jobs.find(j => j.title === "React Developer")).toMatchObject({
      applyEmail: "careers@acme.in",
      emailBasis: "asked",
      cities: ["Thrissur"],
      closesAt: "2027-01-30",
      publisher: "Infopark",
    });
    expect(jobs.find(j => j.company === "Gamma")).toMatchObject({ walkIn: true, applyEmail: null });

    opened = [];
    listed = [card(1, "React Developer", "Acme Labs", "15-Feb-2027")];
    expect(await run()).toMatchObject({ added: 0, closed: 1, open: 2 });
    expect(opened).toEqual([]);
    expect((await readIndex()).entries.find(j => j.title === "React Developer")?.closesAt).toBe("2027-02-15");
  });

  it("keeps the jobs when a park's pages stop making sense", async () => {
    await run();
    listed = [];
    expect(await run()).toMatchObject({ failed: 1, closed: 0, open: 3 });
  });

  it("does not add a park back after an admin removes it", async () => {
    const { removeSource } = await import("./jobs/sources");
    await removeSource("infopark-infopark");
    expect((await listSources()).some(s => s.type === "infopark")).toBe(false);
  });
});
