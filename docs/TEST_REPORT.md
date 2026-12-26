# Test report

26 December 2026, branch `feat/job-assistant`, Windows, Node 24.

## Automated

| Check | Result |
|---|---|
| `npm run check` (TypeScript) | Pass |
| `npm test` | 347 tests in 25 files pass |
| `npm run build` | Pass; 39 pages prerendered, sitemap and robots written |
| `npm run build:functions` | Pass; 9 runtime dependencies |

Covered by tests: sign-in and ownership, jobs and matching, applications, credits and the pass, payment signatures, duplicates, refunds and expiry, rate limits, upload and body limits, log redaction, export and deletion, admin access, suspension, listing removal, AI pause, reading a real PDF.

## The built Cloud Function, run locally

With the body read first, as Cloud Functions does it: health 200; a signed webhook accepted and a wrong signature refused; a 1.1 MB body refused; an ordinary caller refused on admin routes; the job refresh route closed with no secret; API answers marked `no-store`. The function refused the in-memory database in production, as it should.

## In the browser (local app, Auth emulator, in-memory store)

- Admin: all nine tabs load for an admin; an ordinary user sees "Admin access required".
- Suspend with a reason, resolve a support request, and both appear in the audit log.
- Customer: send a support request; the export holds their data; a suspended user sees the notice and can delete the account; the deleted account cannot sign in.
- Privacy, Terms, Refund, Cookies, Contact, Settings and Pricing at 375 px: no sideways scroll, one main heading, no short buttons or fields.
- Built pages: title, description, canonical, one heading and sitemap entry pass on the home page and eight search pages.

## Not tested

- Anything deployed: Cloud Functions, the Vercel forwarding, the schedule, Secret Manager.
- Real Firestore. The Firestore adapter has not run against a database or emulator.
- Real Google sign-in, AI provider, Razorpay checkout or webhook, JSearch from the server.
- Visitor IP behind the two proxies, and so the live rate limits.
- Load, backups and restore.
- Screen readers. Only the sizes named above.
