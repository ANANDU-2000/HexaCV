import { describe, expect, it } from "vitest";
import { FORM_ASKS, knownRows, setupHref, stepsLeft } from "./setup";

const forms = Object.fromEntries(Object.values(FORM_ASKS).flat().map(field => [field, "Yes"]));
const details = { ...forms, phone: "1", city: "Kochi", country: "India", experience: "0", expectedCtc: "4 LPA", noticePeriod: "Immediately" };
const base = { details, rule: { status: "off" }, allowed: true, gmail: { status: "none", available: true } };

describe("what setup still asks", () => {
  it("asks only the details that are missing, then Gmail, times and a yes", () => {
    expect(stepsLeft({ ...base, details: { ...details, expectedCtc: "", phone: "" } })).toEqual(["phone", "expectedCtc", "gmail", "times", "start"]);
    expect(stepsLeft({ ...base, gmail: { status: "connected", available: true } })).toEqual(["times", "start"]);
  });

  it("asks what forms ask, after the basics, until each part is answered", () => {
    const { address: _, privacyOk: __, ...rest } = details as Record<string, string>;
    expect(stepsLeft({ ...base, details: { ...rest, phone: "" } })).toEqual(["phone", "address", "permission", "gmail", "times", "start"]);
    expect(stepsLeft({ ...base, details: rest }, ["address"])[0]).toBe("permission");
  });

  it("shows what is done, now and later", () => {
    const rows = knownRows({ cv: true, skills: 3, roles: ["Tester"], cities: [], step: "english", left: ["english", "gmail", "times", "start"] });
    const state = Object.fromEntries(rows.map(r => [r.label, r.state]));
    expect(state).toMatchObject({ CV: "done", Places: "done", "Your details": "done", "Form answers": "now", Gmail: "later", "Send times": "later" });
  });

  it("asks for Gmail again when Google ended the access", () => {
    expect(stepsLeft({ ...base, gmail: { status: "expired", available: true } })[0]).toBe("gmail");
  });

  it("lets Gmail and a detail be skipped", () => {
    expect(stepsLeft({ ...base, details: { ...details, expectedCtc: "" } }, ["expectedCtc", "gmail"])).toEqual([]);
  });

  it("doesn't ask for Gmail without a pass, or when sending is on already", () => {
    expect(stepsLeft({ ...base, allowed: false })).toEqual(["pass"]);
    expect(stepsLeft({ ...base, rule: { status: "paused" } })).toEqual([]);
  });

  it("leads to the part that isn't done", () => {
    expect(setupHref({ confirmedAt: null, status: "off" })).toBe("/onboarding");
    expect(setupHref({ confirmedAt: "2027-01-01", status: "off" })).toBe("/onboarding?step=more");
    expect(setupHref({ confirmedAt: "2027-01-01", status: "active" })).toBe("/auto-apply");
  });
});
