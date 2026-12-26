import { describe, expect, it } from "vitest";
import { findEmails, routeOf } from "./recipients";

const accepted = (text: string) => findEmails(text).emails.map(e => e.email);

describe("application addresses", () => {
  it.each([
    "We're hiring! Send your resume to careers@acme.in.",
    "Interested candidates can share their CV at priya.hr@acme.co.in",
    "To apply, email your profile to jobs@acme.com with the role in the subject.",
    "Send your updated resume to:\nhiring@startup.io",
    "Frontend fresher openings. Apply via email: talent@acme.com",
  ])("accepts %s", text => {
    expect(accepted(text)).toHaveLength(1);
  });

  // Wording taken from real company-board listings.
  it.each([
    "If you are unable to access or use this online application process and need an alternative method for applying, you may contact us at recruiting_us@druva.com",
    "Candidates with disabilities may request accommodations for all aspects of our hiring process. For more on this, contact us at TA-Ops@purestorage.com if you're invited to an interview.",
    "If you need an accommodation to participate in the application process, please contact hr@rubrik.com.",
    "If you suspect a recruiting scam, please contact us at wwrecruitingteam@commvault.com",
    "Send your resume to noreply@acme.com",
    "Please do not send CVs to hr@acme.com. Apply on our careers page.",
    "Questions about our culture? Reach founder@acme.com",
  ])("refuses %s", text => {
    expect(accepted(text)).toEqual([]);
    expect(findEmails(text).rejected).toHaveLength(1);
  });

  it("keeps the application address when another one is for accessibility", () => {
    const text = "Send your CV to jobs@acme.com.\nFor accommodation requests write to access.team@acme.com.";
    expect(accepted(text)).toEqual(["jobs@acme.com"]);
  });

  it("names the way to apply", () => {
    expect(routeOf("DM me if interested", [], "")).toBe("dm");
    expect(routeOf("I can refer you, comment below", [], "")).toBe("referral");
    expect(routeOf("Apply here", [], "https://acme.com/j")).toBe("website");
    expect(routeOf("We are growing!", [], "")).toBe("unclear");
  });
});
