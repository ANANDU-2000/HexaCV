import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
    fs: {
      strict: true,
      allow: [path.resolve(import.meta.dirname, "../..")],
      deny: ["**/.*"],
    },
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  // Prerendered routes live at <route>/index.html and are served without a
  // trailing slash, matching the static host.
  app.use((req, res, next) => {
    if (req.method !== "GET" || path.extname(req.path)) return next();
    const page = path.join(distPath, decodeURIComponent(req.path), "index.html");
    if (!page.startsWith(distPath + path.sep) || !fs.existsSync(page)) {
      return next();
    }
    res.sendFile(page);
  });

  app.use(express.static(distPath, { redirect: false }));

  // Everything else gets the app shell.
  app.use("*", (_req, res) => {
    const shell = path.resolve(distPath, "app.html");
    res.sendFile(
      fs.existsSync(shell) ? shell : path.resolve(distPath, "index.html")
    );
  });
}
