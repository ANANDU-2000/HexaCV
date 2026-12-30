import { describe, expect, it } from "vitest";
import { toggleSection } from "./optimizerSections";

describe("toggleSection", () => {
  it("leaves the whole CV for the one section chosen", () => {
    expect(toggleSection(["all"], "summary")).toEqual(["summary"]);
  });
  it("adds and removes sections", () => {
    expect(toggleSection(["summary"], "skills")).toEqual(["summary", "skills"]);
    expect(toggleSection(["summary", "skills"], "summary")).toEqual(["skills"]);
  });
  it("goes back to the whole CV when none is left or it is chosen", () => {
    expect(toggleSection(["skills"], "skills")).toEqual(["all"]);
    expect(toggleSection(["summary", "skills"], "all")).toEqual(["all"]);
  });
});
