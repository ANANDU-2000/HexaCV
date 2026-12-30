# End-to-end test report

30 December 2026, branch `fix/workflow-audit`, Windows, Node 24, Java 26.

## Checks

| Check | Before (`a59282e`) | After |
|---|---|---|
| `npm run check` | Pass | Pass |
| `npm test` | 630 tests, 50 files | 648 tests, 51 files, all pass |
| `npm run test:integration` | 9 pass | 19 pass |
| `npm run build` | not recorded | Pass |
| `npm run build:functions` | not recorded | Pass |

GitHub Actions has not run for this branch: nothing is pushed.

## Journeys on the Firebase emulators

`server/integration/journeys.itest.ts`, over HTTP with real Auth and Firestore emulators. OpenRouter, Gmail, Google sign-in for Gmail and Razorpay order creation are stand-ins, so **none of those is verified by this**.

| Journey | Checks | Result |
|---|---|---|
| T1 | Visitor, register, profile, CV, what Home reads | Pass |
| T2 | Sign in, search, filter, save twice, one saved job | Pass |
| T3 | Job to tailored CV and letter to tracker; original CV unchanged; another user cannot open it | Pass |
| T4 | Profile, recommended, gaps, roadmap, progress saved | Pass |
| T5 | Interview set, answer, feedback, history | Pass |
| T6 | Gmail connect, off by default, activate, queue, test send to own address only, tracker, stop | Pass |
| T7 | Forged confirmation refused, signed webhook, duplicate webhook ignored, pass, one credit used | Pass |
| T8 | Admin refused without the claim; users, listings, payments, AI use, audit | Pass |
| T9 | Export, delete, records and sign-in gone | Pass |
| T10 | A guest visit is claimed by one account only | Pass |

Moving a guest's CVs into the new account happens in the browser and is covered by `client/src/_core/hooks/useResumeStorage.test.ts`.

## Journeys in the browser

Chrome against the local app with the Auth emulator, an in-memory database, a stand-in AI and real public job listings. Run from a script that is not in the repository. 16 of 16 pass:

- Signed out, Home asks to log in.
- Register, upload a CV, save the profile, save a job; Home's next step changes accordingly.
- Editor saves a rename; `/cv` opened by address shows it.
- With saving blocked, the editor says "Not saved" and copies nothing to the device; it recovers.
- With the CV list blocked, `/cv` offers "Try again" and Home does not claim there is no CV.
- Keyboard focus is visible on the first twelve tab stops of Home.
- No sideways scroll at 390 and 768 px on 14 pages.
- After the session is removed, `/applications` asks to log in.

`/market` was checked separately at 1280 and 390 px: a dismissed popup stays dismissed, no console errors.

## Not tested

- A real AI model, Gmail account, completed Razorpay payment, Firebase project, Cloud Storage, scheduler or deployment.
- JSearch and Google Analytics.
- Google sign-in in a browser.
- In a browser: applications, Auto Apply, interview, gaps, admin, billing and account deletion flows (covered through the API only), and PDF or DOCX export (unit tests only).
- A real phone or tablet, an on-screen keyboard, a screen reader, reduced motion.
