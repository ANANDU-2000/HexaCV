import { describe, expect, it } from "vitest";
import type { EligibilityCheck, JobMatch } from "@shared/jobs";
import { fitOf } from "./fit";

const check = (label: EligibilityCheck["label"], status: EligibilityCheck["status"]): EligibilityCheck => ({ label, status, detail: "" });
const core = [check("Location", "meets"), check("Work mode", "meets"), check("Experience", "meets")];
const match = (over: Partial<JobMatch> = {}): JobMatch => ({ checks: core, matched: ["React", "SQL"], missing: [], ...over });

describe("fitOf", () => {
  it("is a good fit when the main requirements are met and most named skills are there", () => {
    expect(fitOf(match({ missing: ["Docker"] }))).toBe("good");
  });

  it("has gaps when any requirement differs, whatever else is met", () => {
    expect(fitOf(match({ checks: [...core, check("Education", "differs")] }))).toBe("gaps");
  });

  it("has gaps when more skills are missing than matched", () => {
    expect(fitOf(match({ matched: ["SQL"], missing: ["Go", "Rust"] }))).toBe("gaps");
  });

  it("never treats an unknown main requirement as met", () => {
    expect(fitOf(match({ checks: [core[0], core[1], check("Experience", "unknown")] }))).toBe("unknown");
    expect(fitOf(match({ checks: [core[0]] }))).toBe("unknown");
  });

  it("needs more information when the listing names no skills", () => {
    expect(fitOf(match({ matched: [], missing: [] }))).toBe("unknown");
  });
});
