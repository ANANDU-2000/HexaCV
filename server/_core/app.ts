/**
 * Shared Express app factory. The host (`index.ts`) owns the HTTP server.
 * Does not call listen(); the host owns the HTTP server.
 */
import express, { type Express } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic } from "./static";
import { configureSecurity } from "../middleware/security";
import { jsonBody } from "../middleware/bodyLimit";
import { stripQuery } from "./redact";
import { registerRazorpayWebhook } from "../razorpayWebhook";
import { registerCountryRoutes } from "../countryRoutes";
import { reportClientError, reportServerError } from "./errorReporter";
import { handleJobRefresh } from "../jobs/cronRoute";
import { registerGmailCallback } from "../gmail/routes";
import { loadRuntimeConfig } from "../config/runtimeConfig";
import { registerLogos } from "../logo";
import { registerBrowserRuns } from "../cloudApply/routes";

export type CreateAppOptions = {
  /** Serve Vite `dist/public` SPA (local/Render). Off on Vercel (static CDN). */
  serveClient?: boolean;
};

export function createApp(options: CreateAppOptions = {}): Express {
  const { serveClient = false } = options;
  const app = express();
  app.disable("x-powered-by");

  // Behind a proxy, req.ip must be the visitor, or everyone shares one rate
  // limit. Cloud Functions reached through Vercel is two hops; check it after a
  // deploy and set TRUST_PROXY_HOPS if it differs. Off locally.
  const hops = Number(
    process.env.TRUST_PROXY_HOPS ??
      (process.env.K_SERVICE ? 2 : process.env.RENDER || process.env.TRUST_PROXY ? 1 : 0)
  );
  if (hops > 0) app.set("trust proxy", hops);

  app.use((req, res, next) => {
    try {
      decodeURIComponent(req.path);
      next();
    } catch (err) {
      if (err instanceof URIError) {
        console.warn(`Malformed URI sequence in request URL: ${stripQuery(req.url)}`);
        res.status(400).send("Bad Request: Malformed URI");
        return;
      }
      next(err);
    }
  });

  configureSecurity(app);

  // Answers are per person: keep them out of shared and browser caches.
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  registerLogos(app);

  // Load Firestore-backed runtime config/keys (30s TTL, zero-downtime fallback to process.env).
  app.use("/api", (_req, _res, next) => {
    if (_req.path === "/health") {
      next();
      return;
    }
    loadRuntimeConfig().finally(() => next());
  });

  registerRazorpayWebhook(app);

  app.use("/api", jsonBody());

  // Runtime error reporting — client sends window/global errors here.
  app.post("/api/runtime-error", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    reportClientError({
      message:
        typeof body.message === "string" ? body.message.slice(0, 500) : "client error",
      stack: typeof body.stack === "string" ? body.stack.slice(0, 5000) : undefined,
      url:
        typeof body.url === "string" ? body.url.slice(0, 500) : undefined,
      userAgent: req.headers["user-agent"] || undefined,
    });
    res.json({ ok: true });
  });

  registerCountryRoutes(app);
  registerGmailCallback(app);
  registerBrowserRuns(app);

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ ok: true, service: "hexacv" });
  });

  app.post("/api/jobs/refresh", handleJobRefresh);

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      // Log unexpected tRPC failures (500s + parse errors); expected 4xx are noise.
      onError: ({ error, path, type, ctx, input }) => {
        const code = (error as { code?: string }).code;
        if (
          code === "INTERNAL_SERVER_ERROR" ||
          code === "PARSE_ERROR" ||
          !code
        ) {
          reportServerError({
            message: error?.message || "tRPC error",
            stack: error?.stack,
            method: type,
            path: path,
            userId: (ctx as { user?: { id?: string } | null })
              ?.user?.id ?? null,
            extra: { code },
          });
        }
      },
    })
  );

  if (serveClient) {
    serveStatic(app);
  }

  // Last middleware — catch anything that fell through and report it.
  app.use(
    (
      err: unknown,
      req: { method?: string; url?: string },
      res: { status: (code: number) => { json: (body: unknown) => void } },
      _next: unknown
    ) => {
      // A body that is too large or not JSON is the caller's mistake.
      const status = (err as { status?: number } | null)?.status;
      if (status && status >= 400 && status < 500) {
        res.status(status).json({ error: status === 413 ? "That request is too large." : "Bad request" });
        return;
      }
      const e = err instanceof Error ? err : new Error(String(err));
      reportServerError({
        message: e.message || "Express error",
        stack: e.stack,
        method: req?.method,
        path: req?.url,
      });
      res.status(500).json({ error: "Internal server error" });
    }
  );

  return app;
}
