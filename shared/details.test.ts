import { describe, expect, it } from "vitest";
import { detailLine, detailsFrom, missingDetails } from "./details";

type Sections = Parameters<typeof detailsFrom>[0];
const cv = (content: object): Sections => [{ id: "a", type: "header", order: 1, visible: true, content }] as unknown as Sections;
const header = { name: "Asha Nair", email: "a@b.in", phone: "+91 9000000000", location: "Kochi, Kerala", links: [{ label: "", url: "linkedin.com/in/asha" }] };

describe("one record of details", () => {
  it("asks a fresher only what their CV can't say", () => {
    const details = detailsFrom(cv({ header }), {}, 0);
    expect(details).toMatchObject({ phone: "+91 9000000000", city: "Kochi", country: "India", experience: "0", noticePeriod: "Immediately", linkedin: "https://linkedin.com/in/asha" });
    expect(details).not.toHaveProperty("github");
    expect(missingDetails(details).map(f => f.id)).toEqual(["expectedCtc"]);
  });

  it("never calls someone with a job a fresher", () => {
    const details = detailsFrom(cv({ header, experiences: [{ company: "Acme", role: "Tester", current: true }] }), {}, 0);
    expect(details).toMatchObject({ currentCompany: "Acme", currentTitle: "Tester" });
    expect(missingDetails(details).map(f => f.id)).toEqual(["expectedCtc", "noticePeriod"]);
  });

  it("keeps saved answers over the CV, and the profile's years over an older answer", () => {
    expect(detailsFrom(cv({ header }), { city: "Pune", experience: "1.5" }, 1)).toMatchObject({ city: "Pune", experience: "1.5" });
    expect(detailsFrom(cv({ header }), { experience: "1" }, 3).experience).toBe("3");
  });

  it("takes nothing from the sample CV, and doesn't guess a country", () => {
    expect(detailsFrom(cv({ header: { ...header, name: "Demo Candidate" } }), {}, null)).toEqual({});
    expect(detailsFrom(cv({ header: { ...header, phone: "", location: "Berlin" } }), {}, null)).not.toHaveProperty("country");
  });

  it("answers only what a post asks for", () => {
    const details = { noticePeriod: "30 days", expectedCtc: "6 LPA", currentCtc: "4 LPA" };
    expect(detailLine("Mail your CV with notice period and expected CTC.", details)).toBe("My notice period is 30 days. I expect 6 LPA a year.");
    expect(detailLine("Mail your CV with current and expected salary.", details)).toBe("My current pay is 4 LPA a year. I expect 6 LPA a year.");
    expect(detailLine("Mail your CV.", details)).toBe("");
  });
});
