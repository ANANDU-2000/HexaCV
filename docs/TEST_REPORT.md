# Test report

26 December 2026, branch `fix/post-merge-hardening` (based on the merge of `feat/job-assistant`, `5aa04fa`), Windows.

## Automated

Run in a clean copy on Node 22.24.0 with pnpm 10.4.1 and the frozen lockfile.

| Check | Result |
|---|---|
| `pnpm run check` (TypeScript) | Pass |
| `pnpm test` | 360 tests in 27 files pass |
| `pnpm run build` | Pass; 39 pages prerendered, sitemap and robots written |
| `pnpm run build:functions` | Pass; 9 runtime dependencies |
| `npm run test:integration` (Auth and Firestore emulators) | 9 tests pass |

Unit tests cover: sign-in and ownership, jobs and matching, applications, credits and the pass, payment signatures, duplicates, refunds and expiry, rate limits, AI timeouts, provider failures and malformed replies, the resume parser used without AI, upload and body limits, log redaction, export and deletion, admin access, suspension, listing removal, AI pause, reading a real PDF.

Integration tests cover, against the emulators: email and Google sign-in, a forged token, guest work moving to an account, applications kept and hidden from other users, database rules refusing browser access, two requests for one credit, one payment reported twice, the admin claim, export and deletion.

## In the browser (local app, Auth emulator, in-memory store, fake AI model)

- One full run: sign in, upload a resume, career profile, real job listings, search, city filter, details with skill matches, save, tailored draft, review and reject a change, cover letter, notes, follow-up date, mark applied, PDF download, sign out and in again, second user sees nothing. No console errors.
- The fake model added a skill, a percentage and a degree that were not in the resume. None was shown to the user.
- 38 pages at 375, 390, 430, 768, 1024, 1280 and 1440 px: no sideways scroll; at 375 and 1280 px no unnamed buttons, links or form fields. The resume preview adds a second main heading on CV Studio and the application page.
- Razorpay test mode: a real test order was created and the checkout window opened. Closing it left the account on Free.

## Not tested

- Anything deployed: Cloud Functions, the Vercel forwarding, the schedule, Secret Manager.
- A real Firebase project, including Google sign-in through the popup.
- A real AI model.
- A completed Razorpay payment, refund or webhook delivery from Razorpay.
- JSearch from the server.
- Visitor IP behind the two proxies, and so the live rate limits.
- The CI workflow on GitHub; its steps were run by hand.
- Load, backups and restore.
- Screen readers.
