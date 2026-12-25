# Repository audit

Audited 2026-12-25 on `main` at `5c2e8bd`. Where this file and an older document disagree, this file describes the code.

## Baseline

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | Fails: lockfile still lists `stripe`, `package.json` does not |
| `pnpm run check` | Passes |
| `pnpm run test` | 264 pass, 4 fail. All 4 are 5 s timeouts on the first router import (about 5.5 to 6 s), in the cover letter, JD analyzer, matcher and optimizer suites |
| `pnpm run build` | Passes. Each HTML page is about 380 KB because of an inline Manus script |
| Live `GET /api/health` | 503, "suspended by its owner" (Render) |

## Feature audit

| Feature | What exists | Working? | Action |
|---|---|---|---|
| Authentication | Manus OAuth (`server/_core/oauth.ts`, `sdk.ts`), signed session cookie, guest mode | Not live: backend suspended. Depends on a vendor portal | Replace with Firebase Auth, keep guest mode |
| Resume builder | Upload, scratch, AI and editor flows, templates, PDF export | Guest and local parts run in the browser; anything using the API is down | Keep, restyle |
| AI parsing and rewriting | `fileParser.ts`, `server/ai/`, analyzers, grounding rules, many providers | Covered by tests; down in production | Keep, reduce to OpenRouter |
| Job discovery | None. `recruiter_jobs` is employer-posted and not exposed | No | Build |
| Job matching | Resume against a pasted job description only | Tested | Reuse for matching, add job data and profile |
| Application tracking | None for candidates. `job_applications` is a recruiter table | No | Build |
| Autofill | None | No | Release 2 |
| Payments | Razorpay orders, verify, webhook, admin refund, credit ledger | Unsafe when misconfigured (below) | Keep signature checks, rebuild around the Pro pass |
| Admin | `AdminCRM.tsx`, usage, model routing, refunds. Audit tab is a stub | Partly | Rebuild on `/admin` |
| SEO | Meta tags, JSON-LD, prerender script | Broken (below) | Fix |
| Analytics | Optional Umami loader | Not configured | GA4 with consent |
| PWA | Manifest and service worker | Present | Check cache behaviour after redesign |
| Database | Drizzle on PostgreSQL with an in-memory `mockDb` fallback | Fallback hides failures | Replace with Firestore |

## Defects, by severity

1. **Free paid access on a misconfigured server.** `server/razorpayWebhook.ts` processes unsigned events when `RAZORPAY_WEBHOOK_SECRET` is unset. `verifyAndFulfillCheckout` in `server/payments/razorpay.ts` accepts `order_mock_` orders when no key secret is set.
2. **Silent data loss.** `server/db.ts` and `payments/razorpay.ts` fall back to memory when the database is missing or a query fails, including for payment records.
3. **Fake data in the fallback.** `mockDb` holds demo users, subscriptions and a marketplace item claiming offers at named companies.
4. **Canonical URL points to a dead domain.** `hexacv.hexastacksolutions.com` does not resolve, and `client/index.html` and `scripts/prerender.mts` name it everywhere.
5. **No `robots.txt` or `sitemap.xml`.** Both return the app HTML.
6. **Prerendered pages are never served.** Files are written as `pricing.html` and `resume-examples__in__x.html`, while `vercel.json` rewrites every path to `index.html`.
7. **Zoom disabled.** `maximum-scale=1` in the viewport tag.
8. **Rate limiter is in memory.** It resets on restart and does not work across function instances.
9. **50 MB JSON body limit** in `server/_core/app.ts`.

## Already in good shape

- Razorpay signature comparison is timing-safe and prices are set on the server.
- Identity comes only from the signed session, with regression tests for it.
- Grounding rules stop invented achievements, with tests.
- No committed `.env` or keys. `.env.example` holds placeholders only.
- Security headers and CSP are set and tested.
- No fake testimonials or user counts in the client.

## Documentation conflicts

`docs/architecture/ARCHITECTURE.md` says MySQL (code is PostgreSQL), says Manus OAuth while `.env.example` says `AUTH_PROVIDER=clerk`, and lists routers that are commented out. About 30 Markdown files at the root and in `features/` repeat or contradict `docs/`.
