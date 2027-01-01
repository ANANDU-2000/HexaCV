import { describe, expect, it } from "vitest";
import { setupHref, stepsLeft } from "./setup";

const details = { phone: "1", city: "Kochi", country: "India", experience: "0", expectedCtc: "4 LPA", noticePeriod: "Immediately" };
const base = { details, rule: { status: "off" }, allowed: true, gmail: { status: "none", available: true } };

describe("what setup still asks", () => {
  it("asks only the details that are missing, then Gmail, times and a yes", () => {
    expect(stepsLeft({ ...base, details: { ...details, expectedCtc: "", phone: "" } })).toEqual(["phone", "expectedCtc", "gmail", "times", "start"]);
    expect(stepsLeft({ ...base, gmail: { status: "connected", available: true } })).toEqual(["times", "start"]);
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
