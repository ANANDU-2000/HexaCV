# Milestone 1, first slice: named checks instead of scores

The five older CV tools (CV review, job description analyzer, job matcher,
optimizer, cover letter) showed a percentage and a verdict. They now list what
was checked, what was read to check it, and what was found: "Looks fine",
"Needs attention" or "Not checked". There is no overall score.

## Faults found while verifying, and fixed here

| Fault | Effect before | Fix |
| --- | --- | --- |
| The app saves a CV as a list of sections; CV review, matcher, optimizer and cover letter read the flat shape | A CV saved by the app was refused as "empty" | `flatCv` in `shared/applications.ts` |
| A job asking for "a degree" was matched on that literal word | A B.Tech was reported as not meeting it | `matchEducation` |
| Optimizer section status came from how complete the CV was | "Looks fine" beside "weaker than the job asks for" | Status follows the job comparison |
| Cover letter result used a fixed two-column grid | One word per line on a phone | Columns stack below the large breakpoint |

## What was verified

| Level | Result |
| --- | --- |
| Type check, unit tests (661) | Passed |
| Integration tests with Firebase emulators (19) | Passed |
| App build and functions build | Passed |
| Browser, five tools at 1280px and 390px, with a stand-in AI | Checks shown, no percentage, no sideways scroll |
| Real AI provider, Gmail, Razorpay | Not tested (deferred) |
| Deployed | No |

## Left open

- The scores are still calculated on the server and still order the advice.
  Saved results and API responses carry the numbers; no screen shows them.
- Job keywords are shown in lower case ("react", "aws").
- A tool opened before the CV list has loaded shows an empty list for a moment.
- After "Upload and Parse" the page goes to the editor at the upload address.
