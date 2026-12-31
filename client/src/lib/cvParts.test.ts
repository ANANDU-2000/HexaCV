import { describe, expect, it } from "vitest";
import type { ResumeSection } from "@shared/types";
import { cvParts } from "./cvParts";

const section = (type: string, content: object, visible = true) =>
  ({ id: type, type, order: 1, visible, content }) as unknown as ResumeSection;

describe("cvParts", () => {
  it("says which parts of a CV hold something", () => {
    const parts = cvParts([
      section("header", { header: { name: "Asha", email: "a@example.com", phone: "" } }),
      section("summary", { summary: "Builds web apps." }),
      section("skills", { skills: [{ category: "Web", skills: ["React"] }] }),
    ]);
    expect(parts.filter(p => p.filled).map(p => p.name)).toEqual(["Summary", "Skills"]);
    expect(parts.find(p => p.name === "Name, email, phone")?.filled).toBe(false);
  });

  it("does not count a list whose entries are blank", () => {
    const parts = cvParts([section("skills", { skills: [{ category: "Web", skills: ["  "] }] }), section("experience", { experiences: [{ role: "", company: "" }] })]);
    expect(parts.every(p => !p.filled)).toBe(true);
  });

  it("does not count a hidden section, since it is left out of the CV", () => {
    expect(cvParts([section("summary", { summary: "Hidden" }, false)]).some(p => p.filled)).toBe(false);
  });
});
