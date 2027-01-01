/**
 * The public pages other than the home page. Each is downloaded only by people who
 * open it; the one being opened is fetched before React replaces the prebuilt HTML.
 */
import { COMPARISONS } from "./comparisons";
import { lazyPage } from "./lazyPage";
import { SEO_PAGES } from "./marketing";

export const Terms = lazyPage(() => import("@/pages/Terms"));
export const Privacy = lazyPage(() => import("@/pages/Privacy"));
export const Refund = lazyPage(() => import("@/pages/Refund"));
export const CookiePolicy = lazyPage(() => import("@/pages/Cookie"));
export const Contact = lazyPage(() => import("@/pages/Contact"));
export const Pricing = lazyPage(() => import("@/pages/Pricing"));
export const Market = lazyPage(() => import("@/pages/Market"));
export const Companies = lazyPage(() => import("@/pages/Companies"));
export const ResumeExampleLanding = lazyPage(() => import("@/pages/ResumeExampleLanding"));
export const SeoPage = lazyPage(() => import("@/pages/SeoPage"));
export const ComparisonPage = lazyPage(() => import("@/pages/ComparisonPage"));

type Preloadable = { preload: () => Promise<unknown> };

const BY_PATH = new Map<string, Preloadable>([
  ["/terms", Terms],
  ["/privacy", Privacy],
  ["/refund", Refund],
  ["/cookies", CookiePolicy],
  ["/contact", Contact],
  ["/pricing", Pricing],
  ["/market", Market],
  ["/companies", Companies],
  ...SEO_PAGES.map(page => [page.path, SeoPage] as [string, Preloadable]),
  ...COMPARISONS.map(page => [page.path, ComparisonPage] as [string, Preloadable]),
]);

/** Fetches the code for the page at this address, if it is one of these. */
export async function preloadPage(path: string): Promise<void> {
  const clean = path.replace(/(.)\/+$/, "$1");
  const page = clean.startsWith("/resume-examples/") ? ResumeExampleLanding : BY_PATH.get(clean);
  await page?.preload();
}

/** Everything at once, for the build step that writes the pages to HTML. */
export async function preloadPublicPages(): Promise<void> {
  await Promise.all([ResumeExampleLanding, ...Array.from(BY_PATH.values())].map(page => page.preload()));
}
