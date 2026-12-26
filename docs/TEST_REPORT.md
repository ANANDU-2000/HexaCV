# Test report

26 December 2026, branch `feat/career-intelligence` (from `main` at `8b26a83`), Windows.

## Automated

| Check | Result |
|---|---|
| TypeScript | Pass |
| Unit tests | @@UNIT@@ |
| `npm run build` | Pass; 39 pages prerendered |
| `npm run build:functions` | Pass |
| Integration tests (Auth and Firestore emulators, Firestore on port 8181) | 9 tests pass |

These ran with the existing `node_modules`, not a clean Node 22 install; CI does that on the pull request.

Unit tests cover, for the career tools: ranking and gap rules, roadmaps, interviews, the assistant, resume versions and comparison, application tracking, ownership, export and deletion, credit use and return, running out of credits, AI pause, provider failures and malformed replies, admin counts without content, Word export.

Integration tests cover the existing flows; they do not exercise the new collections.

## In the browser (local app, Auth emulator, in-memory store, fake AI model)

- Register, upload a resume, profile with education and job type, live job listings, recommendations, gap to 30/60/90 plan, tick an activity and reload, interview set and feedback, assistant chat with a job card, copy and compare a resume, download Word (contents checked), interview date and outcome, statistics. No console errors.
- Recommended, gaps, interview, assistant, versions, applications and profile at 360, 768 and 1280 px: no sideways scroll, one main heading, no unlabelled fields.
- Admin AI tab: per-feature counts and costs, no user content.
- Found and fixed here: **Edit** in CV Studio opened "Page Not Found" (also on `main`), and an interview date on an "Applied" job was not listed as coming.

## Not tested

- Anything deployed, a real Firebase project, a real AI model (so the quality of plans, questions, feedback and answers is unjudged).
- A completed Razorpay payment, refund or webhook delivery.
- Screen readers, load, backups and restore.
