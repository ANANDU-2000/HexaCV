import { describe, expect, it } from "vitest";
import { missingBasic, setupSteps } from "./setup";

const fresh = { rule: { confirmedAt: null, resumeId: "", status: "off" }, gmail: { status: "none" } };
const next = (...args: Parameters<typeof setupSteps>) => setupSteps(...args).find(step => !step.done)?.id;

describe("setup steps", () => {
  it("starts with the CV and goes on one step at a time", () => {
    expect(next(fresh, false)).toBe("cv");
    expect(next(fresh, true)).toBe("roles");
    const confirmed = { ...fresh, rule: { ...fresh.rule, confirmedAt: "2026-12-26" } };
    expect(next(confirmed, true)).toBe("gmail");
    const connected = { ...confirmed, gmail: { status: "connected" } };
    expect(next(connected, true)).toBe("limits");
    expect(next({ ...connected, rule: { ...connected.rule, resumeId: "cv1" } }, true)).toBe("activate");
  });

  it("is finished once it is on, and asks for Gmail again when Google ends the access", () => {
    const on = { rule: { confirmedAt: "2026-12-26", resumeId: "cv1", status: "active" }, gmail: { status: "connected" } };
    expect(next(on, true)).toBeUndefined();
    expect(next({ ...on, gmail: { status: "expired" } }, true)).toBe("gmail");
  });
});

describe("the basics on Home", () => {
  const filled = { skills: ["React"], targetRoles: ["React Developer"] };

  it("asks for a CV first", () => {
    expect(missingBasic(false, { skills: [], targetRoles: [] })?.id).toBe("cv");
  });

  it("then for the career profile, while roles or skills are blank", () => {
    expect(missingBasic(true, { skills: [], targetRoles: ["React Developer"] })?.id).toBe("profile");
    expect(missingBasic(true, { skills: ["React"], targetRoles: [] })?.id).toBe("profile");
  });

  it("asks for nothing once both are there", () => {
    expect(missingBasic(true, filled)).toBeNull();
  });
});
