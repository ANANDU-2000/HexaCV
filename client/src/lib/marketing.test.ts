import { describe, expect, it } from "vitest";
import { HOME_FAQ, HOME_META, PRICING_FAQ, SEO_PAGES, seoPage } from "./marketing";

describe("public page copy", () => {
  const metas = [HOME_META, ...SEO_PAGES];

  it("has unique titles and descriptions that fit a search result", () => {
    expect(new Set(metas.map(m => m.title)).size).toBe(metas.length);
    expect(new Set(metas.map(m => m.description)).size).toBe(metas.length);
    for (const meta of metas) {
      expect(meta.title.length, meta.title).toBeLessThanOrEqual(60);
      expect(meta.description.length, meta.description).toBeGreaterThanOrEqual(100);
      expect(meta.description.length, meta.description).toBeLessThanOrEqual(160);
      expect(meta.title + meta.description).not.toContain('"');
    }
  });

  it("only links between pages that exist", () => {
    for (const page of SEO_PAGES) {
      for (const path of page.related) {
        expect(seoPage(path), `${page.path} -> ${path}`).toBeDefined();
        expect(path).not.toBe(page.path);
      }
    }
  });

  it("never promises a job or an interview", () => {
    const all = JSON.stringify([HOME_FAQ, PRICING_FAQ, SEO_PAGES]).toLowerCase();
    for (const claim of ["guaranteed", "get hired", "land your dream", "100%"]) {
      expect(all).not.toContain(claim);
    }
  });
});
