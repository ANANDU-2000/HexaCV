import { describe, expect, it } from "vitest";
import { lastRole, suggestRoles } from "@shared/roleSuggest";

describe("role suggestions", () => {
  it("finds a role from the start of each word", () => {
    expect(suggestRoles("ai eng")[0]).toBe("AI Engineer");
    expect(suggestRoles("full dev")).toContain("Full Stack Developer");
  });
  it("stays quiet for one letter and skips roles already chosen", () => {
    expect(suggestRoles("a")).toEqual([]);
    expect(suggestRoles("ai eng", ["ai engineer"])).not.toContain("AI Engineer");
  });
  it("reads the role being typed after a comma", () => {
    expect(lastRole("Web Developer, ai e")).toEqual({ before: ["Web Developer"], typed: "ai e" });
  });
});
