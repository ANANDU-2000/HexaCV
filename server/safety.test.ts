import { describe, expect, it } from "vitest";
import { EMPTY_PROFILE, type JobSummary } from "@shared/jobs";
import { blockers, matchJob } from "@shared/matching";
import { workRestriction } from "@shared/workRules";
import { claimsMore, levelledSkill } from "@shared/writingRules";
import { isGroundedText, isSafeRewrite } from "./applications/guard";
import { findEmails } from "./recipients";

const accepted = (text: string) => findEmails(text).emails.map(e => e.email);

describe("who may receive a CV", () => {
  it.each([
    "For questions about your application status, contact us at careers@acme.com.",
    "Follow our company profile or write to us at hello@acme.com.",
    "For general enquiries email info@acme.com with your profile.",
    "Send your CV to enquiries@acme.com",
    "We do application development on cloud. Office: hello@acme.com",
    "Job Profile: developer based at Kochi, reach us: hello@acme.com",
  ])("refuses %s", text => {
    expect(accepted(text)).toEqual([]);
  });

  it.each([
    "Interested candidates may share their updated CV to hr@acme.com.",
    "For more details, send your CV to hr@acme.com",
    "Email your profile to talent@acme.com",
    "Send your application and portfolio to hello@acme.com",
  ])("accepts %s", text => {
    expect(accepted(text)).toHaveLength(1);
  });

  it("splits an application address from a questions address on one line", () => {
    expect(accepted("Send your resume to jobs@acme.com; for queries write to info@acme.com")).toEqual(["jobs@acme.com"]);
  });
});

describe("work permit", () => {
  it.each([
    "US citizens only.",
    "This role is open to U.S. citizens only.",
    "Candidates must be authorized to work in the United States.",
    "Remote (US only)",
    "Requires a valid UK work permit.",
    "Applicants must be a Canadian citizen or permanent resident.",
    "We cannot sponsor US visas.",
    "Active secret clearance needed.",
  ])("blocks: %s", text => {
    expect(workRestriction(text)).toBeTruthy();
  });

  it.each([
    "Come and work with us.",
    "Indian citizens only.",
    "You must be authorized to work in India or the US.",
    "You will support our US clients.",
    "Experience with US payroll is required.",
    "Join only if you love building products.",
  ])("leaves alone: %s", text => {
    expect(workRestriction(text)).toBeNull();
  });

  it("rules the job out", () => {
    const job = { cities: [], skills: [], minYears: null, level: "unknown", workMode: "unknown", salary: null, company: "Acme", workRule: "US citizens only." } as unknown as JobSummary;
    expect(blockers(matchJob(job, EMPTY_PROFILE)).map(c => c.label)).toEqual(["Work permit"]);
  });
});

describe("skill levels", () => {
  const cv = "Skills: little react, QuickBooks (basic), Node.js, Machine Learning\nUsed REST APIs in a college project";

  it("keeps the level the person gave", () => {
    expect(levelledSkill("React", cv)).toBe("React (basic)");
    expect(levelledSkill("QuickBooks", cv)).toBe("QuickBooks (basic)");
    expect(levelledSkill("Node.js", cv)).toBe("Node.js");
    expect(levelledSkill("Machine Learning", cv)).toBe("Machine Learning");
    expect(levelledSkill("CSS", "Basic knowledge of HTML, CSS")).toBe("CSS (basic)");
  });

  it("does not state a little as a lot", () => {
    expect(claimsMore("I build dashboards with React.", cv)).toEqual(["react"]);
    expect(claimsMore("I have basic React experience and use Node.js.", cv)).toEqual([]);
    expect(isGroundedText("Developer who works with React and QuickBooks.", cv)).toBe(false);
  });

  it("allows a skill the CV also states in full", () => {
    expect(claimsMore("Built a dashboard in React.", `${cv}\nBuilt a dashboard in React`)).toEqual([]);
  });

  it("does not turn using into integrating", () => {
    expect(isSafeRewrite("Used REST APIs in a college project", "Integrated REST APIs in a college project", "REST APIs", cv)).toBe(false);
  });
});
