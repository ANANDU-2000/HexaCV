# Implementation roadmap

> Historical plan. Pricing has since changed to: Free (2 credits a month), Starter ₹149 for 7 days, Pro ₹499 for 30 days, Pro Plus ₹999 for 30 days.

Product: AI job search and application assistant for India tech, early career.

**Decisions:** Firebase backend (Auth, Firestore, Storage, Cloud Functions in `asia-south1`), Vercel frontend, Razorpay ₹299 one-time 30-day Pro pass, Ledger design system, Chrome autofill in release 2.

## Release 1

| Phase | Work | Done when |
|---|---|---|
| 0 | Baseline, audit, cleanup report | Reports written |
| 1 | SEO fixes: domain, robots, sitemap, prerender output, app shell, Manus script removed | Built output serves per-route HTML with correct canonical |
| 2 | Firebase Auth and Firestore replace Manus, Drizzle and `mockDb`; OpenRouter only | Tests pass against the emulator; no fallback data path |
| 3 | Job providers (JSearch, Greenhouse, Lever), ingestion, profile, matching, Discover, detail, Saved | Real jobs load with source and date; match reasons come from stored data |
| 4 | Application studio and tracker | A package can be prepared, saved and tracked |
| 5 | Razorpay Pro pass | Success, failure, duplicate, bad signature, refund and expiry tests pass |
| 6 | Design pass on all screens | Checked at 375, 390, 430, 768, 1024, 1280 and 1440 |
| 7 | Landing, search pages, GA4, Search Console | Funnel events recorded with consent |
| 8 | Admin, security, privacy, deployment docs | Full walk-through passes |

## Release 2

Chrome extension for Greenhouse and Lever forms (the user always submits), SEO admin, blog, support inbox.

## Rules

- A feature is complete when backend, data, frontend, error handling and tests work together.
- No invented jobs, salaries, scores or achievements. No percentage match score.
- A missing secret turns the feature off. It never falls back to fake data.
- No deploy, push to `main` or live payment without the owner's approval.

## Target data model

`users/{uid}` with `resumes`, `savedJobs`, `applications`; `jobs/{dedupeHash}`; `jobSources`; `orders`; `webhookEvents`; `entitlements/{uid}`; `aiUsage`; `dailyStats`; `auditLogs`; `config/plans`. Client access to Firestore and Storage is denied; the API is the only path.

## Limits to design around

- JSearch free plan: about 200 requests a month (confirm on the RapidAPI dashboard). Results are cached and shared.
- Greenhouse and Lever are per-company boards, so the company list is curated by hand.
- Firestore has no full-text search: jobs carry `searchTokens`.
- Cloud Functions needs the Blaze plan. Vercel Hobby is for non-commercial use.
