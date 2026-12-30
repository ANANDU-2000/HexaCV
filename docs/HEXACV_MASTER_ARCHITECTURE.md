# HexaCV master architecture

30 December 2026, `main` at `c2d45be` (merge of PR #19). This describes the code. Where an older document disagrees, the code wins.

The route map, tRPC procedures, collections and roles are listed in [COMPLETE_WORKFLOW_AUDIT.md](COMPLETE_WORKFLOW_AUDIT.md) and are not repeated here.

## Shape

```
Browser (React 19, Vite 7, Tailwind 4, wouter)          Vercel
  │  tRPC 11 + Firebase ID token
  ▼
Express on Cloud Functions (asia-south1)
  ├─ Firestore through DocStore (browsers have no direct access)
  ├─ Cloud Storage (uploaded CVs)
  ├─ OpenRouter      (all AI)
  ├─ Razorpay        (passes)
  ├─ Gmail API       (Auto Apply)
  └─ Job sources     (Greenhouse, Lever, JSearch, Technopark, Infopark)
Scheduled: ingestJobs (hourly), autoApply (every 5 minutes)
```

## Server modules

| Folder or file | Owns |
|---|---|
| `server/_core` | App setup, sign-in context, environment |
| `server/routers.ts` | CV, AI tools, billing, account and support procedures |
| `server/jobs` | Fetching, normalising, de-duplicating, expiry, search, source health |
| `server/career` | Recommendations, gaps, roadmaps, interview practice, assistant |
| `server/applications` | Drafts, review of AI changes, tracker |
| `server/automation`, `gmail`, `hiring`, `recipients` | Auto Apply and its address rules |
| `server/cv` | CV writing studio |
| `server/billing`, `payments`, `credits.ts` | Plans, passes, credits |
| `server/admin` | Admin reports, health, audit |
| `server/usageTracker.ts` | Every AI call: model choice, fallbacks, cost, spend limits |

Rules shared by browser and server are in `shared/` (plans, job shapes, matching, applications, skills).

## AI layer

The spec asks for a structured AI service layer. Most of it exists.

| Capability | State |
|---|---|
| Feature-specific and versioned prompts | Yes (`promptVersions.ts`) |
| Structured JSON output and validation | Yes, per feature; not one shared wrapper |
| Timeouts, retries, fallback models | Yes (`usageTracker.ts`, `AI_FALLBACK_MODELS`) |
| Token, cost and spend limits, admin pause | Yes |
| Credit enforcement | Partly: some tools need a balance but spend nothing (audit S1) |
| Grounding against invented facts | Yes (`ai/grounding.ts`, second-model review of drafts) |
| A second AI provider | No. One provider, several models |

Default model: `deepseek/deepseek-v4.1-flash`. **No call to a real model has been verified in this repository's tests.**

## Job ingestion

One `JobProvider` interface (`server/jobs/providers.ts`) feeds one normaliser, de-duplication key and index. Adding a source means one provider plus a `jobSources` entry.

| Source | How | Permission |
|---|---|---|
| Greenhouse, Lever | Public board APIs | Public by design; per-company terms not reviewed |
| JSearch | Paid API, monthly quota | Provider terms allow use in a product; rights of the original sites are not established |
| Technopark, Infopark | **Reads the parks' HTML pages**, two requests a second | `robots.txt` allows it. Their terms of use have not been reviewed, and no written permission is on file |

## Hosting and delivery

GitHub Actions runs type check, unit tests, emulator tests and both builds. Vercel serves the site; functions are deployed by hand. The site is also an installable web app (`manifest.json`, service worker). There is no browser extension, push notification or outbound notification email.

## Where new features fit

| New capability | Fits as |
|---|---|
| Job sources | A new provider |
| Alerts and notifications | A `notifications` collection, one scheduled function, an email sender (none exists) |
| Company pages | A read model built from the job index |
| Contacts | A collection linked to applications, added to export and deletion |
| Chrome extension | A separate package using the same tRPC API with its own narrowly scoped sign-in |

Every new user collection must be added to `server/account/data.ts`.
