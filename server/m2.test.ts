import { describe, expect, it } from "vitest";
import { isDirectAts } from "@shared/jobs";
import { extractSkills } from "@shared/skills";
import { cautionFlagsFor } from "./jobs/caution";
import { normalizeJob } from "./jobs/normalize";
import { PROVIDERS } from "./jobs/providers";

describe("M2 — Ashby & SmartRecruiters adapters", () => {
  it("parses Ashby postings with India location and compensation", async () => {
    const fetchJson = async () => ({
      organizationName: "Example AI",
      jobs: [
        {
          id: "ash-1",
          title: "Business Analyst",
          location: "Bengaluru, India",
          workplaceType: "Hybrid",
          descriptionPlain: "Strong SQL, Excel and MIS reporting required.",
          jobUrl: "https://jobs.ashbyhq.com/example/ash-1",
          publishedAt: "2026-12-20T00:00:00Z",
          employmentType: "FullTime",
          compensation: { compensationTierSummary: "₹12L – ₹16L" },
        },
      ],
    });
    const res = await PROVIDERS.ashby.fetchJobs(
      { type: "ashby", token: "example", company: "Example AI" },
      { fetch: async () => new Response(JSON.stringify(await fetchJson())) }
    );
    expect(res.requests).toBe(1);
    expect(res.jobs[0]).toMatchObject({
      externalId: "ash-1",
      title: "Business Analyst",
      company: "Example AI",
      location: "Bengaluru, India",
      salary: "₹12L – ₹16L",
      workplaceType: "Hybrid",
    });
    const normalized = normalizeJob("ashby", "ashby-example", res.jobs[0]);
    expect(normalized?.cities).toEqual(["Bengaluru"]);
    expect(normalized?.skills).toEqual(expect.arrayContaining(["SQL", "Excel", "MIS Reporting"]));
    expect(isDirectAts("ashby")).toBe(true);
  });

  it("parses SmartRecruiters postings, filters to India, and skips already-known ids", async () => {
    const calls: string[] = [];
    const fakeFetch = async (url: string | URL | Request) => {
      const s = String(url);
      calls.push(s);
      if (s.includes("/postings?")) {
        return new Response(
          JSON.stringify({
            totalFound: 3,
            content: [
              { id: "us-1", name: "Sales US", location: { city: "Austin", country: "us" } },
              { id: "in-known", name: "HR Associate", location: { city: "Bengaluru", country: "in" } },
              { id: "in-new", name: "Marketing Executive", location: { city: "Mumbai", country: "in" } },
            ],
          })
        );
      }
      return new Response(
        JSON.stringify({
          id: "in-new",
          name: "Marketing Executive",
          company: { name: "Swiggy" },
          location: { city: "Mumbai", country: "in", fullLocation: "Mumbai, India" },
          jobAd: { sections: { jobDescription: { title: "Role", text: "<p>Digital Marketing, Google Ads and Meta Ads</p>" } } },
          releasedDate: "2026-12-25T10:00:00Z",
        })
      );
    };
    const res = await PROVIDERS.smartrecruiters.fetchJobs(
      { type: "smartrecruiters", token: "Swiggy", company: "Swiggy" },
      { fetch: fakeFetch as typeof fetch },
      id => id === "in-known"
    );
    expect(res.kept).toEqual([{ externalId: "in-known", closesAt: null }]);
    expect(res.jobs).toHaveLength(1);
    expect(res.jobs[0].externalId).toBe("in-new");
    expect(calls.some(u => u.includes("us-1"))).toBe(false);
    const normalized = normalizeJob("smartrecruiters", "smartrecruiters-swiggy", res.jobs[0]);
    expect(normalized?.cities).toEqual(["Mumbai"]);
    expect(normalized?.skills).toEqual(expect.arrayContaining(["Digital Marketing", "Google Ads", "Meta Ads"]));
    expect(isDirectAts("smartrecruiters")).toBe(true);
  });
});

describe("M2 — Broad-horizontal skills & scam-consultancy caution shield", () => {
  it("recognises non-tech skills across sales, marketing, HR and finance", () => {
    const found = extractSkills(
      "Looking for B2B sales, Lead Generation, HubSpot, Digital Marketing, Tally Prime, GST reconciliation, Payroll and Talent Acquisition."
    );
    expect(found).toEqual(
      expect.arrayContaining([
        "B2B Sales",
        "Lead Generation",
        "HubSpot",
        "Digital Marketing",
        "Tally",
        "GST",
        "Payroll",
        "Talent Acquisition",
      ])
    );
    expect(extractSkills("We want someone with great attitude")).toEqual([]);
  });

  it("flags upfront fees, messaging-only, guaranteed income and personal email addresses", () => {
    expect(cautionFlagsFor("Data Entry", "Pay a refundable security deposit and registration fee")).toHaveLength(1);
    expect(cautionFlagsFor("WFH Job", "Contact only on WhatsApp for joining")).toHaveLength(1);
    expect(cautionFlagsFor("Hiring", "No interview direct joining")).toHaveLength(1);
    expect(cautionFlagsFor("Sales", "Send CV", "hiring123@gmail.com")).toEqual([
      "Uses a personal email address — verify the company domain first",
    ]);
    expect(cautionFlagsFor("Software Engineer", "Standard interview process on our portal", "careers@company.in")).toEqual([]);
  });
});
