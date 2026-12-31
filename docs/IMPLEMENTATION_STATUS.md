# Implementation status

30 December 2026 (M0, M1 Core, M1 Part 2, M1 QA fixes, M2, Batch A shell/anchors, M3 MV3 Co-Pilot extension, M4 manual follow-ups + Outlook Mail.Send client, and OpenRouter `max_tokens: 4096` fix verified locally; uncommitted pending local git identity). **Built and tested locally with stand-ins for Google/Outlook and real local Chrome + Edge checks. Live Razorpay approval, Google OAuth verification, and Azure Entra ID setup (for Outlook) are external blockers before public paid launch.** See [TEST_REPORT.md](TEST_REPORT.md) and [AUTO_APPLY_ARCHITECTURE.md](AUTO_APPLY_ARCHITECTURE.md).

## What was already working

- Resume upload, parsing, builder, templates and PDF export (the browser-only parts).
- Grounding rules that stop AI inventing achievements, with tests.
- Keyword comparison of a resume against a pasted job description.
- Razorpay signature checks, with server-set prices.
- Security headers and no committed keys.

Sign-in, AI and payments did not work in production: the server was suspended.

## What was removed, and why

| Removed | Why |
|---|---|
| Manus sign-in, runtime script and helpers | Tied to a vendor portal; about 370 KB per page |
| PostgreSQL, Drizzle, Prisma and the in-memory fallback | Replaced by Firestore; the fallback hid failures and held invented data |
| Paid-access shortcuts (unsigned webhooks, mock orders) | Anyone could get the paid plan on a misconfigured server |
| Stripe, S3, organisations, marketplace, recruiter, affiliate code | Outside the product |
| ₹99 credit bundles and ATS "scores" | Replaced by the pass; the scores were not real measurements |
| Fake account controls (delete, password, 2FA, notifications, provider picker) | They did nothing |
| Editing API keys from the admin screen | Keys belong in Secret Manager, and the screen showed parts of them |
| Render blueprint, Dockerfile, Docker Compose, Docker publish job | Hosting moved to Cloud Functions. If anything pulls `hexastack/hexacv` from Docker Hub, it will stop getting updates |
| Duplicate and outdated documents | Moved to `docs/archive/` |

Everything removed is still in Git history.

## What is built

- **Sign-in:** Firebase (Google, email), guest work carried over.
- **Jobs:** Greenhouse, Lever, Ashby, SmartRecruiters, JSearch, Technopark and Infopark listings (M2 added Ashby + SmartRecruiters adapters, 10 live-verified India boards yielding +322 live listings locally, Direct ATS badges, 40 business/sales/marketing/HR/finance/ops skills, and deterministic scam/consultancy caution flags in `server/jobs/caution.ts`), normalised, de-duplicated and expired; official hiring-page recipient verification (`server/recipients/official.ts`); search, filters, hiring snapshot (`/market`), saved jobs, career profile.
- **Matching:** eligibility separate from skills ("5 of 6 listed skills"), no percentages.
- **Onboarding & workspace (M1 Part 2):** unified 4-step `/onboarding` (CV upload → confirm profile → job preferences → application channel, preserving guest drafts), unified `/applications` with Queue tab (`?view=queue`), 6 legacy AI tools consolidated into `/cv?tool=<id>` with legacy redirects, and `/vs/arya`, `/vs/fastapply`, `/vs/lazyapply`, `/vs/simplify` comparison SEO pages.
- **Applications:** tailored resume with a review of changes, cover letter, answers, tracker with follow-up dates. Website applications are submitted by the user.
- **Auto Apply** (`/auto-apply`): hiring posts, Gmail sending (`gmail.send` only), rules, send queue, scheduled worker, admin settings, send-credit metering (`server/automation/sendCredits.ts`, charged only when Gmail accepts), manual human-confirmed follow-up email drafts & sending (`server/automation/followUp.ts` + `FollowUpEmailCard.tsx`, `$0` CASA), and Microsoft Graph `Mail.Send`-only client scaffold (`server/outlook/client.ts`, fails closed until Entra ID keys are set).
- **Chrome and Edge extension, 0.2.0** (`extension/`): load-unpacked Manifest V3 autofill extension (`activeTab`, `storage`, `scripting` only; zero auto-submit, blocks password/OTP/card/Aadhaar/PAN/SSN/CAPTCHA, saves job URLs to `/apply/new?url=&title=`).
- **AI reliability fix:** `server/_core/llm.ts` defaults `max_tokens` to `4096` (fixes OpenRouter `402 Payment Required` caused by reserving `65,536` output tokens); `server/usageTracker.ts` no longer trips the circuit breaker on `402`.
- **CV files:** original upload metadata + download/delete routes (`resume.files`, `resume.downloadFile`, `resume.deleteFile`).
- **Recommendations and gaps** (`/recommended`, `/gaps`): listed jobs ranked by shared skills and roles, and missing skills grouped by importance, both without AI. AI writes only the 30, 60 and 90-day plan.
- **Interview practice** (`/interview`): five questions per topic, up to three feedback tries per question, history and progress.
- **Career assistant** (`/assistant`): saved chats; job cards come only from our listings and links are stripped.
- **Resume versions** (`/cv/versions`): history, restore, copies for a job, comparison, rule-based suggestions, real DOCX export.
- **Application tracking:** interview date, outcome note, statistics, coming interviews, save a tailored CV as a resume. Reminders are in the app only.
- **Credits:** one credit writes a learning plan, gives a set of five questions with feedback, or covers 10 assistant messages. A failed AI call returns it.
- **Payments:** One-time non-renewing passes defined in `shared/plans.ts` (`config/plans` overrideable): **Free** (2 credits/mo), **Starter** (₹149 / 7 days, 15 credits, 25 sends), **Pro** (₹499 / 30 days, 60 credits, 100 sends), **Pro Plus** (₹999 / 30 days, 120 credits, 200 sends), **Sprint 90** (₹2,499 / 90 days, 300 credits, 600 sends, 15/day). Test mode gate (`RAZORPAY_LIVE=true` required for live keys), webhook signature check, idempotent fulfillment, concurrent refund lock + `X-Razorpay-Idempotency`.
- **Design and SEO:** new navigation and layout, landing and search pages, sitemap, robots, GA4 after consent.
- **Admin:** overview with date ranges and drop-off funnel, users, job sources and listings, payments and refunds, AI cost and pause, SEO checks, support, system health, audit log.
- **Security (incl. M0 hardening):** per-route rate limits, upload content checks, 1 MB body limit, redacted logs, suspended accounts blocked, data export and account deletion, prompt-injection XML delimiters + untrusted-data rule in `pipelineOrchestrator.ts`, stream-capped SSRF reader in `official.ts`, atomic in-flight lock `claimBuild` preventing duplicate credit sharing on `generateFullResume`, `shrinkPass` credit floor (`>= used`), concurrent refund lock in `adminRefundPaymentOrder`.
- **Hosting:** Cloud Functions `api` and scheduled `ingestJobs`; `/api` forwarded from Vercel.

## Database changes

A new, empty Firestore. Nothing was migrated and the old database was not touched. Browsers have no direct access.

| Collections | Hold |
|---|---|
| `users`, `careerProfiles`, `guestSessions`, `deletedAccounts` | Accounts and profiles |
| `resumes`, `resumeHistory`, `jobDescriptions`, `builds`, `resumeEvaluations`, `cloudBackups` | Resume work |
| `jobs`, `jobIndex`, `jobSources`, `providerUsage`, `locks` | Listings and refresh |
| `savedJobs`, `applications` | The user's job search |
| `roadmaps`, `interviews`, `conversations`, `chatCounters` | Career tools. Included in export and deletion. Single-field queries, so no new indexes |
| `subscriptions`, `paymentOrders`, `creditBalances`, `creditCharges`, `creditLedger`, `usage` | Passes and credits |
| `aiUsage`, `aiDaily`, `modelRouting`, `promptVersions` | AI cost and settings |
| `supportTickets`, `auditLogs`, `config` | Support, admin history, settings |

If the old database holds anyone's paid ₹99 credits, they are owed the service or a refund. This has not been checked.

## Admin access

The `/admin` page and every admin request require the Firebase claim `role: "admin"`; a suspended or demoted account is refused. How to grant it: [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md). Admins see account details, counts, payments and support messages, never resume contents, chats or interview answers; the AI tab shows calls, failures and estimated cost per feature. Changes are written to `auditLogs`.

## What is left

Before launch (yours):

- Deploy, following [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).
- Secrets, Razorpay test keys and webhook, support email.
- OpenRouter key, and the Google client in [GMAIL_OAUTH_SETUP.md](GMAIL_OAUTH_SETUP.md); Google verification before public use.
- Firebase Blaze and budget alert; Vercel Pro if charging.
- Legal review of Privacy, Terms, Refund and Cookie text.
- GA4 property and Search Console.
- Accent colour updated in PR #17 to Apple Blue `#0071E3` / `#0066CC` (passes WCAG AA contrast against white; confirm before M1 whether to keep `#0071E3` or adopt Warm Paper & Graphite `#B45621`).
- Move local `.env`, Firebase Admin SDK JSON, and Google `client_secret_*.json` out of the OneDrive-synced repo root.

Not built (release 2 or later): Outlook OAuth UI/callback routes (client module ready in `server/outlook/client.ts`, awaits Entra ID credentials), Chrome Web Store publishing, `gmail.readonly` reply detection (deferred to ≥500 paid users due to annual Google CASA Tier 2 cost), blog and content management, editing SEO text in admin, plan and limit editing in admin, replying to support requests inside the app.

## Known limitations

- The assistant's job cards and links are enforced in code; the wording of a reply is only instructed, so it can still be wrong.
- Education and job-type checks read the listing text and can miss or misread a requirement.
- Learning links come from a short hand-picked list; skills outside it show none.
- A new email account with no name shows as "Admin User" in the sidebar. It grants no access. (Older behaviour, not yet fixed.)
- Never run against a real Firebase project or AI model. Firestore is tested on the emulator only; Razorpay only up to opening a test checkout.
- The small AI tools need a credit balance but do not use a credit; the daily quota limits them.
- ~~Two full resume generations for the same build can run at once on one credit.~~ Fixed in M0 via transactional `claimBuild` lock.
- Several AI steps of up to 60 seconds each can together pass the function's 120 second limit.
- Without AI, the built-in resume parser is approximate. Users should check the result.
- All API calls share a limit of 150 per 15 minutes per IP address, so people behind one office or campus address share it.
- Vercel installs with `npm install`, which ignores `pnpm-lock.yaml` and the `wouter` patch. Two lockfiles are kept.
- Rate limits are counted per server instance (up to 5), and reset on restart.
- The visitor's IP depends on an assumed proxy count. Check it after deploy.
- Admin reports read whole collections. Fine for thousands of records; they will get slow and cost more beyond that.
- The user list shows the newest 200; find others by exact email.
- Visitor countries, devices and traffic sources are only in Google Analytics, and only for visitors who accept it.
- A payment confirmed only by webhook records no GA `purchase`. Use the order records for money.
- Account deletion keeps payment records and anonymous AI cost rows. It is not a single transaction; if it fails part way, run it again.
- One resume template.
- The older `/builder` editor still sits beside the newer CV tools.
- Original uploaded files can be kept but there is no screen to download or delete them one by one.
- No database backups are configured.
- The deployed function pins direct dependencies only.
