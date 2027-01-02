import type { Request, Response, NextFunction, Express } from 'express';
import superjson from 'superjson';

// Production CSP — this is the primary policy when the Node app serves HTML
// directly (local `npm start` on Render, or any direct hit to the API origin).
// The Vercel CDN (the main user-facing origin) is covered by the identical
// policy injected into the built HTML by `vitePluginMetaCsp` (vite.config.ts),
// plus CDN headers in vercel.json. Keeping the two consistent avoids a
// header+meta double-enforcement mismatch.
//
// Reasoning for each directive:
//  - script-src has no 'unsafe-inline' or 'unsafe-eval' in production (the
//    built HTML carries no inline scripts; JSON-LD is data, not script). Both
//    are kept in dev for Vite/React tooling. https://checkout.razorpay.com is
//    required for the Razorpay Checkout SDK loaded at runtime for payments, and
//    the Google hosts for analytics the visitor has accepted.
//  - frame-src allows Razorpay's checkout iframe; frame-ancestors 'none' stops
//    other origins from framing the app (duplicates X-Frame-Options DENY).
//  - object-src/base-uri/form-action are pinned to safe defaults.
//  - ws:/wss: are dev-only (Vite HMR) but harmless to keep in the header the
//    Node server sends; the HTML meta CSP (prod) omits them.
//  - Upgrade-insecure-requests is omitted intentionally, so plain-http local
//    development keeps working.
// Exported so the Vite build injects the SAME production policy as an HTML
// <meta http-equiv="Content-Security-Policy"> tag (vite.config.ts metaCsp), and
// security regression tests can assert the header shape. The meta/header pair
// is kept identical so a browser enforcing both sees no conflict.
export function contentSecurityPolicy(isProduction: boolean): string {
  // Firebase Auth: its API hosts, the popup helper script and the auth iframe.
  const firebaseConnect =
    "https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com";
  // Local development may point at the Firebase Auth emulator.
  const emulator = isProduction ? "" : " http://127.0.0.1:9099";

  // Google Analytics, which the page loads only after the visitor accepts.
  const tagManager = "https://www.googletagmanager.com";
  const analyticsHosts = "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com";

  const scriptSrc = isProduction
    ? `'self' https://checkout.razorpay.com https://apis.google.com ${tagManager}`
    : `'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://apis.google.com ${tagManager}`;
  const connectSrc = `'self' https://fonts.googleapis.com https://fonts.gstatic.com https://checkout.razorpay.com ${firebaseConnect} ${analyticsHosts}${
    isProduction ? "" : ` ws: wss:${emulator}`
  }`;
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src ${connectSrc}`,
    `img-src 'self' data: blob: ${analyticsHosts}`,
    `frame-src https://checkout.razorpay.com https://api.razorpay.com https://hexacv.firebaseapp.com${emulator}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

// Custom security headers middleware
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // X-XSS-Protection is REMOVED (deprecated; often a downgrade vector in legacy
  // Edge). Modern browsers rely on CSP + X-Content-Type-Options instead.
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), browsing-topics=()');
  // HSTS is HTTPS-only: never sent over plaintext (local dev / http:// ingress),
  // which is what "send it unreasonably" would mean. Render terminates TLS and
  // forwards X-Forwarded-Proto: https, so this becomes active in production.
  if (req.protocol === "https") {
    const hstsMaxAge = 60 * 60 * 24 * 365; // 1 year
    res.setHeader('Strict-Transport-Security', `max-age=${hstsMaxAge}; includeSubDomains`);
  }
  const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
  res.setHeader('Content-Security-Policy', contentSecurityPolicy(isProduction));
  next();
}

// In-memory rate limiter. Each limiter keeps its own counts, per IP address.
// Counts are per server instance, so these are a brake on abuse, not a quota:
// paid AI use is limited by credits, daily quotas and the spend ceiling.
type Window = { count: number; resetTime: number };

const TOO_MANY = 'Too many requests. Please try again later.';

export function rateLimiter(limit: number, windowMs: number, cost: (req: Request) => number = () => 1) {
  const windows = new Map<string, Window>();
  return (req: Request, res: Response, next: NextFunction) => {
    const units = cost(req);
    if (units === 0) return next();

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    if (windows.size > 10_000) {
      windows.forEach((w, key) => {
        if (now > w.resetTime) windows.delete(key);
      });
    }

    let record = windows.get(ip);
    if (!record || now > record.resetTime) {
      record = { count: 0, resetTime: now + windowMs };
      windows.set(ip, record);
    }
    record.count += units;

    if (record.count > limit) {
      // tRPC calls need tRPC's own error shape, or the client cannot read the message.
      const error = req.originalUrl?.startsWith('/api/trpc')
        ? superjson.serialize({ message: TOO_MANY, code: -32029, data: { code: 'TOO_MANY_REQUESTS', httpStatus: 429 } })
        : TOO_MANY;
      res.status(429).json({ error });
      return;
    }

    next();
  };
}

/** The procedures a tRPC path asks for: "a.b,c.d" is a batch of two. */
export function trpcProcedures(path: string): string[] {
  let list = path.replace(/^\//, '');
  try {
    list = decodeURIComponent(list);
  } catch {
    // Malformed paths are rejected earlier; count them as written.
  }
  return list.split(',').filter(Boolean);
}

/** Calls allowed per hour and IP. A trailing dot covers a whole router. */
export const PROCEDURE_LIMITS: Array<[name: string, perHour: number]> = [
  ['ai.', 30],
  ['jobs.explain', 20],
  ['applications.draft', 20],
  ['career.createRoadmap', 10],
  ['interview.start', 20],
  ['interview.answer', 60],
  ['assistant.send', 60],
  ['voice.', 40],
  ['billing.createCheckoutSession', 20],
  ['resume.parse', 15],
  ['support.create', 10],
  ['backup.save', 30],
  ['account.export', 5],
  ['account.delete', 5],
];

/** Small reads the page repeats every second or two while a form is being filled. */
const LIVE_READS = ['cloudApply.live', 'cloudApply.forms'];
/** A call for nothing else. Mixed with anything else it counts as any other call. */
export const isLiveRead = (req: Pick<Request, 'method' | 'path'>) => {
  const asked = req.path.startsWith('/trpc/') ? trpcProcedures(req.path.slice('/trpc/'.length)) : [];
  return req.method === 'GET' && asked.length > 0 && asked.length <= LIVE_READS.length && asked.every(p => LIVE_READS.includes(p));
};

export function configureSecurity(app: Express) {
  // Apply security headers to all routes
  app.use(securityHeaders);

  // All API calls. Razorpay's webhooks are signed and must not be turned away.
  app.use('/api', rateLimiter(150, 15 * 60 * 1000, req => (/^\/(webhooks|logo|browser)\//.test(req.path) || isLiveRead(req) ? 0 : 1)));
  // Watching forms fill must not use up the calls the rest of the app needs.
  app.use('/api', rateLimiter(1200, 15 * 60 * 1000, req => (isLiveRead(req) ? 1 : 0)));
  // One list shows many logos, and each is kept by the browser for a month.
  app.use('/api/logo', rateLimiter(400, 15 * 60 * 1000));
  // Our own browser asks for a job and reports it. Each call needs that job's pass.
  app.use('/api/browser', rateLimiter(600, 15 * 60 * 1000));
  app.use('/api/runtime-error', rateLimiter(20, 15 * 60 * 1000));

  // Costly or sensitive procedures, counted even inside a batched request.
  for (const [name, perHour] of PROCEDURE_LIMITS) {
    const matches = (p: string) => (name.endsWith('.') ? p.startsWith(name) : p === name);
    app.use('/api/trpc', rateLimiter(perHour, 60 * 60 * 1000, req => trpcProcedures(req.path).filter(matches).length));
  }
}
