import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_PLANS, rupees } from "@shared/plans";
import { HOME_FAQ, SEO_PAGES } from "./marketing";
import { homeGraph, llmsTxt } from "./searchFiles";

const site = "https://www.hexacv.online";
const read = (file: string) => readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8");

describe("unknown addresses", () => {
  const { rewrites } = JSON.parse(read("vercel.json")) as { rewrites: { source: string; destination: string }[] };
  const shell = rewrites.filter(r => r.destination === "/app.html");
  const screens = shell[0].source.match(/^\/:screen\(([^)]+)\)\/:rest\*$/)![1].split("|");

  // Written to HTML by scripts/prerender.mts, so Vercel finds the file without a rewrite.
  const prebuilt = (path: string) =>
    ["/", "/pricing", "/market", "/companies", "/terms", "/privacy", "/refund", "/cookies", "/contact"].includes(path) ||
    path.startsWith("/resume-examples/");

  it("sends only the app's own screens to the app shell", () => {
    expect(shell).toHaveLength(1);
    expect(screens).not.toContain("404");
  });

  it("covers every address the app routes", () => {
    const routes = Array.from(read("client/src/App.tsx").matchAll(/<Route path=\{?"([^"]+)"/g), m => m[1]);
    expect(routes.length).toBeGreaterThan(30);
    const missing = routes.filter(path => path !== "/404" && !prebuilt(path) && !screens.includes(path.split("/")[1]));
    expect(missing).toEqual([]);
  });
});

describe("llms.txt", () => {
  const text = llmsTxt(site);

  it("answers the home page questions and links every search page", () => {
    for (const item of HOME_FAQ) expect(text).toContain(item.a);
    for (const page of SEO_PAGES) expect(text).toContain(`${site}${page.path}`);
  });

  it("states the plan defaults", () => {
    expect(text).toContain(rupees(DEFAULT_PLANS.pro.pricePaise));
    expect(text).not.toContain("undefined");
  });
});

describe("home structured data", () => {
  it("names the company and the prices, and claims no ratings", () => {
    const json = JSON.stringify(homeGraph(site));
    expect(json).toContain('"@type":"Organization"');
    expect(json).toContain(`"price":"${DEFAULT_PLANS.starter.pricePaise / 100}"`);
    expect(json).not.toContain("aggregateRating");
  });
});
