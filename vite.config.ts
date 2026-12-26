import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { contentSecurityPolicy } from "./server/middleware/security";

/**
 * Injects the PRODUCTION Content-Security-Policy as a <meta> tag into the built
 * HTML. The main user-facing origin is served from Vercel's CDN as static
 * output (dist/public) — an Express response header never reaches that HTML.
 * The meta policy is identical to what `securityHeaders` sends on the API
 * origin (see server/middleware/security.ts), so browsers see one consistent
 * policy whichever origin they loaded the document from.
 *
 * Dev-only: skipped entirely (no meta in dev, Vite HMR needs its own rules).
 */
function vitePluginMetaCsp(): Plugin {
  let buildingProduction = false;
  return {
    name: "security-meta-csp",
    configResolved(config) {
      // `vite build` runs with mode "production" by default. Do not rely on
      // process.env.NODE_ENV — Vite does not always export it before plugin
      // hooks run (e.g. a bare `npx vite build` without cross-env).
      buildingProduction = config.command === "build" && config.mode === "production";
    },
    transformIndexHtml(html, ctx) {
      if (buildingProduction) {
        return {
          html,
          tags: [
            {
              tag: "meta",
              attrs: {
                "http-equiv": "Content-Security-Policy",
                content: contentSecurityPolicy(true).replace("; frame-ancestors 'none'", ""),
              },
              injectTo: "head-prepend",
            },
          ],
        };
      }
      return html;
    },
  };
}

const plugins = [
  react(),
  tailwindcss(),
  vitePluginMetaCsp(),
];

const rootDir = import.meta.dirname.replaceAll("\\", "/");

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": `${rootDir}/client/src`,
      "@shared": `${rootDir}/shared`,
      "@server": `${rootDir}/server`,
      "@assets": `${rootDir}/attached_assets`,
    },
  },
  envDir: rootDir,
  root: `${rootDir}/client`,
  publicDir: `${rootDir}/client/public`,
  build: {
    outDir: `${rootDir}/dist/public`,
    emptyOutDir: true,
  },
  server: {
    host: true,
    allowedHosts: ["localhost", "127.0.0.1"],
    fs: {
      strict: true,
      allow: [rootDir],
      deny: ["**/.*", "**/.data/**", "**/.git/**", "**/*.env", "**/*adminsdk*.json", "**/client_secret*.json", "**/*.{pem,crt,key}"],
    },
  },
});
