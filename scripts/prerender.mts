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

const SITE_URL = "https://www.hexacv.online";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist", "public");

const ROOT_MARKER = '<div id="root"></div>';

interface RouteSpec {
  path: string;
  title?: string;
  description?: string;
}

/** Static marketing routes (auth/app routes are excluded — no SEO value, client-only). */
const STATIC_ROUTES: RouteSpec[] = [
  { path: "/" },
  {
    path: "/pricing",
    title: "Pricing — free to start, Pro ₹299 for 30 days | HexaCv",
    description:
      "HexaCV is free to start with 2 credits a month. The Pro pass is ₹299 for 30 days and 60 credits, with no auto-renewal.",
  },
  { path: "/terms", title: "Terms of Service | HexaCv" },
  { path: "/privacy", title: "Privacy Policy | HexaCv" },
  { path: "/refund", title: "Refund Policy | HexaCv" },
  { path: "/cookies", title: "Cookie Policy | HexaCv" },
];

function buildRouteList(): RouteSpec[] {
  const routes = [...STATIC_ROUTES];
  for (const r of getAllResumeExampleRoutes()) {
    const example = getResumeExample(r.country, r.role);
    if (!example) continue;
    routes.push({
      path: r.path,
      title: `${example.job.title} resume for ${example.countryName} | HexaCv`,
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

Sitemap: ${SITE_URL}/sitemap.xml
`;

/** Replace per-page title/description/canonical in the template. */
function injectMeta(
  template: string,
  { title, description, path: routePath }: RouteSpec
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
  // The landing page's structured data (app + FAQ) belongs to "/" only.
  if (routePath !== "/") {
    page = stripJsonLd(page);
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
    const { render } = (await server.ssrLoadModule(
      "/client/src/prerender-entry.tsx"
    )) as { render: (url: string) => string };

    const routes = buildRouteList();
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
