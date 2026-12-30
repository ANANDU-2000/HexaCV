import { describe, expect, it } from "vitest";
import { COMPARISONS, comparisonBySlug } from "./comparisons";

describe("comparison SEO pages", () => {
  it("covers arya, fastapply, lazyapply and simplify with unique metadata", () => {
    expect(COMPARISONS.map(c => c.slug)).toEqual(["arya", "fastapply", "lazyapply", "simplify"]);
    expect(new Set(COMPARISONS.map(c => c.title)).size).toBe(COMPARISONS.length);
    expect(new Set(COMPARISONS.map(c => c.description)).size).toBe(COMPARISONS.length);
    for (const page of COMPARISONS) {
      expect(page.title.length, page.title).toBeLessThanOrEqual(60);
      expect(page.description.length, page.description).toBeGreaterThanOrEqual(100);
      expect(page.description.length, page.description).toBeLessThanOrEqual(160);
      expect(comparisonBySlug(page.slug)?.path).toBe(`/vs/${page.slug}`);
      expect(page.rows.length).toBeGreaterThanOrEqual(6);
    }
  });

  it("never makes outcome guarantees or fabricated percentage claims", () => {
    const all = JSON.stringify(COMPARISONS).toLowerCase();
    for (const claim of ["guaranteed", "get hired", "land your dream", "100%", "10x"]) {
      expect(all).not.toContain(claim);
    }
  });
});
