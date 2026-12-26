/** Serves the built client. Kept apart from vite.ts so servers that don't need Vite don't bundle it. */
import express, { type Express } from "express";
import fs from "fs";
import path from "path";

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
