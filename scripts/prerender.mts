/**
 * Prerender (SSG) — renders the marketing routes to static HTML in dist/public.
 *
 * Loads the app through Vite's SSR module loader (`ssrLoadModule`) so JSX, the
 * `@/` alias, and `import.meta.env` are handled exactly like in the client build.
 * Each route is rendered via `client/src/prerender-entry.tsx` (wouter ssrPath +
 * stubbed tRPC, no network), injected into `<div id="root">` of the built
 * `index.html`, with per-page title/description/canonical overrides.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import {
  getAllResumeExampleRoutes,
  getResumeExample,
} from "../client/src/lib/resumeExamples";

type Marketing = typeof import("../client/src/lib/marketing");
type ComparisonsMod = typeof import("../client/src/lib/comparisons");

const SITE_URL = "https://www.hexacv.online";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist", "public");

const ROOT_MARKER = '<div id="root"></div>';

interface RouteSpec {
  path: string;
  title?: string;
  description?: string;
  /** Structured data added to this page. */
  jsonLd?: object;
}

/** Static marketing routes (auth/app routes are excluded — no SEO value, client-only). */
const STATIC_ROUTES: RouteSpec[] = [
  {
    path: "/pricing",
    title: "Pricing — free to start, pay once, no auto-renewal | HexaCV",
    description:
      "HexaCV is free to start with 2 credits a month. Paid passes are bought once and never renew by themselves.",
  },
  {
    path: "/market",
    title: "India Hiring Snapshot | HexaCV",
    description:
      "Live hiring snapshot from verified job listings on HexaCV: open roles by field, work mode, experience level and city.",
  },
  { path: "/terms", title: "Terms of Service | HexaCV" },
  { path: "/privacy", title: "Privacy Policy | HexaCV" },
  { path: "/refund", title: "Refund Policy | HexaCV" },
  { path: "/cookies", title: "Cookie Policy | HexaCV" },
  { path: "/contact", title: "Contact and support | HexaCV" },
];

const ld = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

/** The home page FAQ and the search pages, from the same words the pages show. */
function marketingRoutes({ HOME_FAQ, HOME_META, SEO_PAGES }: Marketing): RouteSpec[] {
  return [
    {
      path: "/",
      ...HOME_META,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "FAQPage",
            mainEntity: HOME_FAQ.map(item => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          },
          {
            "@type": "VideoObject",
            name: "How HexaCV auto applies for jobs",
            description: "Applied to 200 jobs and no interview? See how HexaCV finds jobs that fit, writes a CV and email for each one and sends them from your own Gmail. Example data.",
            thumbnailUrl: `${SITE_URL}/video/hexacv-tour.jpg`,
            contentUrl: `${SITE_URL}/video/hexacv-tour.mp4`,
            uploadDate: "2027-01-01T00:00:00+05:30",
            duration: "PT39S",
          },
        ],
      },
    },
    ...SEO_PAGES.map(page => ({
      path: page.path,
      title: page.title,
      description: page.description,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: page.name, item: `${SITE_URL}${page.path}` },
        ],
      },
    })),
  ];
}

function buildRouteList(marketing: Marketing, comparisons: ComparisonsMod): RouteSpec[] {
  const routes = [
    ...marketingRoutes(marketing),
    ...STATIC_ROUTES,
    ...comparisons.COMPARISONS.map(page => ({
      path: page.path,
      title: page.title,
      description: page.description,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: page.heading, item: `${SITE_URL}${page.path}` },
        ],
      },
    })),
  ];
  for (const r of getAllResumeExampleRoutes()) {
    const example = getResumeExample(r.country, r.role);
    if (!example) continue;
    routes.push({
      path: r.path,
      title: `${example.job.title} resume for ${example.countryName} | HexaCV`,
      description: `ATS-friendly ${example.job.title} resume example for ${example.countryName} — grounded rewrites from your real experience, no invented metrics. Build yours free.`,
    });
  }
  return routes;
}

function stripJsonLd(html: string): string {
  return html.replace(
    /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
    ""
  );
}

/**
 * Shell served for every route that is not prerendered (dashboard, builder,
 * sign-in, unknown URLs). Empty root, kept out of search results.
 */
function appShell(template: string): string {
  return stripJsonLd(template)
    .replace(/\s*<link rel="canonical" href="[^"]*" \/>/, "")
    .replace(
      /<meta name="robots" content="[^"]*" \/>/,
      '<meta name="robots" content="noindex, follow" />'
    );
}

function sitemapXml(routes: RouteSpec[]): string {
  const urls = routes
    .map((r) => `  <url><loc>${SITE_URL}${r.path}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /dashboard
Disallow: /onboarding
Disallow: /applications
Disallow: /apply/
Disallow: /auto-apply
Disallow: /profile
Disallow: /saved
Disallow: /recommended
Disallow: /gaps
Disallow: /interview
Disallow: /assistant
Disallow: /cv
Disallow: /builder

Sitemap: ${SITE_URL}/sitemap.xml
`;

/** Replace per-page title/description/canonical in the template. */
function injectMeta(
  template: string,
  { title, description, jsonLd, path: routePath }: RouteSpec
): string {
  let page = template;
  if (title) {
    page = page.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
    page = page.replace(
      /<meta name="title" content="[^"]*" \/>/,
      `<meta name="title" content="${title}" />`
    );
    page = page.replace(
      /<meta property="og:title" content="[^"]*" \/>/,
      `<meta property="og:title" content="${title}" />`
    );
  }
  if (description) {
    page = page.replace(
      /<meta name="description" content="[^"]*" \/>/,
      `<meta name="description" content="${description}" />`
    );
    page = page.replace(
      /<meta property="og:description" content="[^"]*" \/>/,
      `<meta property="og:description" content="${description}" />`
    );
  }
  const url = `${SITE_URL}${routePath}`;
  page = page.replace(
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${url}" />`
  );
  page = page.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${url}" />`
  );
  page = page.replace(
    /<meta property="twitter:url" content="[^"]*" \/>/,
    `<meta property="twitter:url" content="${url}" />`
  );
  if (title) {
    page = page.replace(
      /<meta property="twitter:title" content="[^"]*" \/>/,
      `<meta property="twitter:title" content="${title}" />`
    );
  }
  if (description) {
    page = page.replace(
      /<meta property="twitter:description" content="[^"]*" \/>/,
      `<meta property="twitter:description" content="${description}" />`
    );
  }
  // The structured data in the template describes the home page only.
  if (routePath !== "/") {
    page = stripJsonLd(page);
  }
  if (jsonLd) {
    page = page.replace("</head>", () => `${ld(jsonLd)}\n  </head>`);
  }
  // Search Console ownership, when verified by tag rather than by DNS.
  const verification = process.env.VITE_GSC_VERIFICATION;
  if (verification && routePath === "/") {
    page = page.replace("</head>", () => `<meta name="google-site-verification" content="${verification}" />\n  </head>`);
  }
  return page;
}

/** `/pricing` -> `pricing/index.html`, so static hosts serve it at `/pricing`. */
function outFileName(routePath: string): string {
  if (routePath === "/") return "index.html";
  return `${routePath.replace(/^\//, "")}/index.html`;
}

async function main(): Promise<void> {
  await mkdir(DIST, { recursive: true });
  const template = await readFile(path.join(DIST, "index.html"), "utf8");

  // Load the app through Vite so JSX, aliases, and import.meta.env are handled.
  const server = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error",
  });
  try {
    const { render, preloadPublicPages } = (await server.ssrLoadModule(
      "/client/src/prerender-entry.tsx"
    )) as { render: (url: string) => string; preloadPublicPages: () => Promise<void> };
    await preloadPublicPages();

    const routes = buildRouteList(
      (await server.ssrLoadModule("/client/src/lib/marketing.ts")) as Marketing,
      (await server.ssrLoadModule("/client/src/lib/comparisons.ts")) as ComparisonsMod
    );
    for (const route of routes) {
      const html = render(route.path);
      let page = template.replace(ROOT_MARKER, `<div id="root">${html}</div>`);
      page = injectMeta(page, route);
      const out = outFileName(route.path);
      await mkdir(path.dirname(path.join(DIST, out)), { recursive: true });
      await writeFile(path.join(DIST, out), page);
      console.log(`[prerender] ${route.path} -> ${out} (${page.length} bytes)`);
    }
    await writeFile(path.join(DIST, "app.html"), appShell(template));
    await writeFile(path.join(DIST, "sitemap.xml"), sitemapXml(routes));
    await writeFile(path.join(DIST, "robots.txt"), ROBOTS_TXT);
    console.log(`[prerender] done — ${routes.length} pages, app shell, sitemap, robots`);
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error("[prerender] failed:", err);
  process.exit(1);
});
