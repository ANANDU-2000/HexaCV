import { describe, expect, it } from "vitest";
import { EMPTY_PROFILE, type CareerProfile } from "@shared/jobs";
import { suggestRoles } from "@shared/roles";
import { answersFrom, firstName, profileWith, questionsFor, stillCounts } from "./firstVisit";
import { setupHref } from "./setup";

type Sections = Parameters<typeof answersFrom>[0]["sections"];
const cv = (content: object): Sections => [{ id: "a", type: "header", order: 1, visible: true, content }] as unknown as Sections;
const fresher = cv({
  header: { name: "ASHA NAIR", targetRole: "Digital Marketing Executive", location: "Cochin, Kerala" },
  skills: [{ category: "Tools", skills: ["SEO", "Excel", "Canva"] }],
  educations: [{ degree: "BBA" }],
});
const saved: CareerProfile = { ...EMPTY_PROFILE, skills: ["Tally"], yearsExperience: 2, targetRoles: ["Accountant"], cities: ["Pune"], education: "bachelors" as CareerProfile["education"], minSalaryLpa: 4 };

describe("first visit", () => {
  it("offers what the CV says, and asks for years only when it doesn't", () => {
    const answers = answersFrom({ sections: fresher, profile: EMPTY_PROFILE, name: "ASHA NAIR", newCv: true });
    expect(answers).toMatchObject({ name: "Asha", years: 0, roles: ["Digital Marketing Executive"], cities: ["Kochi"], remote: true, ready: false });
    expect(answers.skills).toEqual(expect.arrayContaining(["SEO", "Excel", "Canva"]));
    expect(questionsFor(answers)).toEqual(["found", "roles", "cities"]);

    const bare = answersFrom({ sections: cv({ header: { name: "Ravi" } }), profile: EMPTY_PROFILE, newCv: true });
    expect(questionsFor(bare)).toEqual(["found", "years", "roles", "cities"]);
  });

  it("keeps what an account already holds, and adds a new CV's skills", () => {
    const answers = answersFrom({ sections: fresher, profile: saved, newCv: true });
    expect(answers).toMatchObject({ years: 2, roles: ["Accountant"], cities: ["Pune"] });
    expect(answers.skills).toEqual(expect.arrayContaining(["Tally", "SEO"]));
  });

  it("saves only what was asked", () => {
    const answers = { ...answersFrom({ sections: fresher, profile: EMPTY_PROFILE, newCv: true }), skills: ["SEO", "seo"], remote: false };
    const next = profileWith(answers, saved, true);
    expect(next).toMatchObject({ skills: ["SEO", "Tally"], yearsExperience: 0, targetRoles: ["Digital Marketing Executive"], cities: ["Kochi"], workModes: ["hybrid", "onsite"], minSalaryLpa: 4, education: "bachelors" });
    expect(next).not.toHaveProperty("updatedAt");
    expect(profileWith(answers, saved, false).skills).toEqual(["SEO"]);
    expect(profileWith({ ...answers, remote: true }, { ...saved, workModes: ["onsite"] }, false).workModes).toEqual(["onsite", "remote"]);
    expect(profileWith(answers, { ...saved, workModes: ["remote"] }, false).workModes).toEqual(["hybrid", "onsite"]);
  });

  it("offers roles in their own line of work first", () => {
    expect(suggestRoles(["Accountant"], ["SEO"]).slice(0, 3)).toEqual(["Accountant", "Accounts Executive", "Finance Executive"]);
    expect(suggestRoles([], ["Python", "React", "SEO"])[0]).toBe("Software Developer");
    expect(suggestRoles([], [])).toHaveLength(8);
    expect(new Set(suggestRoles(["accountant"], []).map(r => r.toLowerCase())).size).toBe(suggestRoles(["accountant"], []).length);
  });

  it("drops answers left over from another CV", () => {
    const answers = { ...answersFrom({ sections: fresher, profile: EMPTY_PROFILE, newCv: true }), draftId: "a" };
    expect(stillCounts(answers, "a", false)).toBe(true);
    expect(stillCounts(answers, "b", true)).toBe(false);
    expect(stillCounts(answers, undefined, true)).toBe(false);
    expect(stillCounts({ ...answers, ready: true }, undefined, true)).toBe(true);
    expect(stillCounts(null, "a", true)).toBe(false);
  });

  it("reads a shouted name as a name", () => {
    expect([firstName("ASHA NAIR"), firstName("Ravi K"), firstName("AJ Menon"), firstName(null)]).toEqual(["Asha", "Ravi", "AJ", ""]);
  });

  it("sends people to the part of setup they haven't done", () => {
    expect(setupHref({ confirmedAt: null })).toBe("/onboarding");
    expect(setupHref({ confirmedAt: "2027-01-01T00:00:00Z" })).toBe("/auto-apply");
  });
});
