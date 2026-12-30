# Complete workflow audit

30 December 2026. Code audited: local `main` at `a59282e` (merges of PRs #16, #17, #18). GitHub could not be reached when the audit started, so the remote was not re-checked. No application code was changed before this file was written.

Where this file and an older document disagree, this file describes the code.

The findings below carry their status after the fixes on branch `fix/workflow-audit`. Results are in [E2E_TEST_REPORT.md](E2E_TEST_REPORT.md).

## Baseline on the untouched code

| Check | Result |
|---|---|
| `npm run check` | Pass |
| `npm test` | 630 tests in 50 files pass |
| `npm run test:integration` (Auth and Firestore emulators, Java 26) | 9 tests pass |

## Architecture

| Layer | What runs |
|---|---|
| Web | React 19, Vite 7, Tailwind 4, wouter. Marketing routes are prerendered by `scripts/prerender.mts` |
| API | tRPC 11 on Express (`server/_core/app.ts`). Firebase Cloud Functions in `asia-south1` |
| Sign-in | Firebase Auth. The browser sends a Bearer ID token; the server verifies it on every request (`server/_core/context.ts`) |
| Data | Firestore through the `DocStore` interface (`server/store`), with an in-memory version for tests and local runs. Browsers have no direct access (rules deny everything) |
| Files | Cloud Storage, server only |
| Scheduled | `ingestJobs` (job refresh), `autoApply` (every 5 minutes) |
| Hosting | Vercel serves the site and rewrites `/api` to the function. Deploys are by hand |
| CI | `.github/workflows`: check, unit tests, emulator tests, build, functions build |

## Roles

| Role | Can |
|---|---|
| Visitor / guest | Public pages, job search, up to 3 CV drafts kept in the browser, CV upload parsing |
| User | Everything signed in, own data only |
| Admin | Firebase claim `role: "admin"`; `/admin` and every `admin.*` and `jobSources.*` procedure |
| Suspended | Data export and account deletion only |

## Routes

| Area | Routes |
|---|---|
| Public | `/`, `/pricing`, `/market`, `/contact`, `/terms`, `/privacy`, `/refund`, `/cookies`, `/resume-examples/:country/:role`, the search pages in `SEO_PAGES` |
| Sign-in | `/login`, `/register` |
| Home and account | `/dashboard`, `/dashboard/settings`, `/dashboard/billing`, `/billing/success`, `/billing/failed`, `/profile` |
| Jobs | `/jobs/:id?`, `/jobs/add`, `/saved`, `/recommended` |
| CV | `/cv`, `/cv/view`, `/cv/versions`, `/builder/*`, `/dashboard/{ats,analyzer,jd-analyzer,matcher,optimizer,cover-letter}` |
| Applications | `/apply/new`, `/applications`, `/applications/:id`, `/auto-apply` |
| Career tools | `/gaps`, `/interview`, `/assistant` |
| Admin | `/admin` |

Phones have five bottom tabs (Home, Find Jobs, Applications, My CV, Settings); the desktop sidebar has the same five plus career tools.

## API

`public` needs no sign-in. Everything else needs a signed-in, unsuspended user unless noted.

| Router | Procedures |
|---|---|
| `auth` | `me` (public), `updateProfile`, `convertGuest`, `setEvaluationOptOut` |
| `resume` | `parse` (public), `list`, `get`, `create`, `update`, `delete`, `restore`, `duplicate`, `getHistory`, `restoreVersion`, `files`, `downloadFile`, `deleteFile`, `buildStatus`, `startBuild` |
| `jobDescription` | `list` (public), `create`, `delete` |
| `jobs` | `search`, `get`, `snapshot` (public), `save`, `unsave`, `saved`, `explain` |
| `profile` | `get`, `save`, `skillsFromResume` |
| `applications` | `list`, `get`, `create`, `draft`, `writeEmail`, `save`, `saveAsResume`, `remove` |
| `automation` | rules, queue, confirm, send, pause, stop, cancel, retry, resolve; `admin.*` (admin) |
| `gmail` | `status`, `connect`, `finish`, `disconnect` |
| `hiring` | `analyze`, `save`, `list`, `remove` |
| `cv` | `writing`, `write`, `choose` |
| `career`, `interview`, `assistant` | recommendations, gaps, roadmaps, practice sets, chats |
| `ai` | CV generation and checks. Signed in and at least one credit |
| `billing` | `plans` (public), `status`, `history`, `createCheckoutSession`, `verifyRazorpayPayment` |
| `support`, `backup` | own tickets and saved reports |
| `account` | `export`, `delete` (also when suspended) |
| `admin`, `jobSources` | admin only |

HTTP outside tRPC: `POST /api/webhooks/razorpay` (signature checked), `GET /api/gmail/callback` (one-time state), `POST /api/runtime-error` (rate limited, redacted), `/api/health`, `/api/jobs/refresh`, country lookups.

## Database collections

| Group | Collections |
|---|---|
| Account | `users`, `careerProfiles`, `guestSessions`, `deletedAccounts` |
| CV | `resumes`, `resumeHistory`, `cvFiles`, `cvWritings`, `jobDescriptions`, `builds`, `resumeEvaluations`, `cloudBackups` |
| Jobs | `jobs`, `jobIndex`, `jobSources`, `providerUsage`, `savedJobs`, `recipientChecks`, `locks` |
| Applications | `applications`, `hiringPosts`, `confirmedContacts`, `automationRules`, `automationQueue`, `automationLog`, `sendCharges` |
| Gmail | `gmailConnections`, `gmailStates`, `gmailPending` |
| Career tools | `roadmaps`, `interviews`, `conversations`, `chatCounters` |
| Money | `subscriptions`, `paymentOrders`, `creditBalances`, `creditCharges`, `creditLedger`, `usage` |
| AI and admin | `aiUsage`, `aiDaily`, `aiUserSpend`, `modelRouting`, `promptVersions`, `config`, `supportTickets`, `auditLogs` |

## External integrations

| Service | Used for | State on this machine |
|---|---|---|
| Firebase Auth and Firestore | Sign-in and data | Emulators only |
| Cloud Storage | Uploaded CV files | Not exercised |
| OpenRouter | All AI | Not verified against a real model in this audit |
| Gmail API | Auto Apply sending | Stand-in only. No real email has been sent |
| Razorpay | Passes | Test keys; no completed payment or webhook verified |
| Greenhouse, Lever | Job listings | Real public boards load locally |
| JSearch | Job listings | Not verified |
| Google Analytics | After consent | Not verified |

## Working

Verified by the existing tests or by reading the code path.

- Sign-in with email and Google, token verification, deleted-account tombstone.
- Ownership checks on every procedure that takes a record id.
- Admin routes need the claim; admins do not see CV contents, chats or answers.
- Razorpay: server-set price, checkout and webhook signatures, amount and currency check, a pass granted once in a transaction, refunds, live keys refused unless `RAZORPAY_LIVE=true`.
- Auto Apply guards: off by default, Test mode, daily, weekly and monthly limits, one application per role and address, job and deadline re-check before sending, unclear sends never resent.
- Jobs: normalised, de-duplicated, expired; a failed fetch never closes jobs; saved jobs outlive closed listings.
- Credits change in transactions; failed AI work returns the credit.
- Upload validation, 1 MB body limit, per-route rate limits, redacted error logs.

## Broken

| Id | Severity | Problem | Where | Status |
|---|---|---|---|---|
| B1 | High | For a signed-in user, a failed CV save, delete or restore was written to the browser and reported as success. A failed list showed this device's drafts as the account's, and drafts left behind were uploaded into whichever account signed in next | `client/src/_core/hooks/useResumeStorage.ts` | Fixed |
| B2 | High | After Gmail accepted an email, an error while recording it could mark it "failed", and a retry would send it twice | `server/automation/send.ts` | Fixed |
| B3 | Medium | The data export left out Auto Apply rules, assistant counters, AI spend and the Gmail address. Deletion left unfinished Gmail sign-in records | `server/account/data.ts`, `server/gmail/connection.ts` | Fixed |
| B4 | Low | A missing or foreign CV or job description answered "Something went wrong" instead of "not found" | `server/routers.ts` | Fixed |
| B5 | High | Found by the browser journeys. Opening or reloading `/cv` or `/builder?id=` showed a signed-in person no CVs: the pages asked before sign-in was restored and were treated as a guest. A save in that moment went to the device | `client/src/_core/hooks/useResumeStorage.ts` | Fixed |
| B6 | Low | Found by the browser journeys. Signed-in pages had one `<main>` landmark inside another | `client/src/shared/ui/sidebar.tsx` | Fixed |

## Incomplete

| Id | Gap | Status |
|---|---|---|
| I1 | Home did not point to a missing CV or career profile or show saved jobs, and said "No CV yet" while CVs were loading or had failed to load | Fixed |
| I2 | The career profile holds job preferences only. Education, experience, projects and certifications live in the CV, so nothing is typed twice | Open: product decision |
| I3 | There is no "Saved" or "Prepared" application status. Saved jobs are a separate list; "Preparing" and "Ready to apply" cover prepared | Open: product decision |
| I4 | Jumping straight to "Interview" or "Offer" records no applied date. No date is invented; statistics still count it as sent | Left as is, on purpose |

## Duplicate implementations

- The older `/builder` editor and `/dashboard/*` AI panels sit beside the newer CV studio.
- `ai.generateInterviewQuestions` duplicates the interview practice feature. It and `ai.improveBullets`, `ai.improveSummary`, `ai.improveProjectBullets`, `ai.generateLinkedInAbout`, `ai.atsAudit` and `ai.generateRecruiterOutreach` are not called by the web app. They are still reachable by any signed-in user with a credit.

## Security observations (not changed; product decisions)

| Id | Observation | Current bound |
|---|---|---|
| S1 | Several `ai.*` tools need a credit balance but do not spend one | 30 calls an hour per IP, 20 a day free, a 30-day spend budget per user |
| S2 | `resume.parse` uses AI for guests, although a code comment says guests get no paid AI | 3 a day per IP per server instance, 15 an hour |
| S3 | ID tokens are not checked for revocation | Up to one hour after a password change or disable. Deleted accounts are blocked |
| S4 | Rate limits are held in memory per server instance | Credits and spend limits are in the database |
| S5 | Unclaimed `gmailStates` and `gmailPending` records have no time-to-live cleanup | They expire on use after 10 minutes |

## Missing tests

Added with the fixes: the CV storage hook, a database error after a send, export completeness, not-found codes, the Home next step, and ten product journeys on the emulators (`server/integration/journeys.itest.ts`).

Still missing:

- No browser tests are kept in the repository. The browser journeys ran from a local script.
- No test renders a React component.
- Nothing checks that a newly added user collection is in export and deletion.

## Documentation conflicts

As found. The affected files now carry a correction or a "historical" notice.

| Document says | Code does |
|---|---|
| `ENVIRONMENT_SETUP.md`, `IMPLEMENTATION_STATUS.md`, `IMPLEMENTATION_ROADMAP.md`: one ₹299 Pro pass | Free (2 credits a month), Starter ₹149 / 7 days, Pro ₹499 / 30 days, Pro Plus ₹999 / 30 days (`shared/plans.ts`, overridable by `config/plans`) |
| `docs/README.md`: Cursor task order starting with a Stripe `upgradePlan` fix | No Stripe and no `upgradePlan` |
| `architecture/ARCHITECTURE.md` calls itself the source of truth: Drizzle, MySQL, single Node process | Firestore on Cloud Functions |
| `ai/`, `ops/`, `design/`, `tasks/`, `payments/`, `product/` files mention Stripe, Manus, Drizzle or Postgres | Removed |
| `TEST_REPORT.md`: 449 tests, emulator tests not run | 630 tests; emulator tests run |
| `IMPLEMENTATION_STATUS.md`: Auto Apply not merged; accent `#C5622A` | Merged; accent is `#0066CC` |
