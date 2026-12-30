# Milestone 5: real service integration

30 December 2026. Baseline `main` at `37891dc`; changes are on branch `fix/m5-integration`.

## Result

| Integration | Against the real service |
|---|---|
| Razorpay (test mode) | **Tested.** Orders, two payments, one failed attempt, signature checks and one refund. Webhook *delivery* from Razorpay is blocked. |
| OpenRouter | **Blocked.** No API key. None of the eight AI features has run against a real model. |
| Gmail | **Blocked.** No Google OAuth client, encryption key, test account or test mailbox. |

So the final objective is met for payments only. AI and email are tested with stand-ins.

## How each check is classed

- **Real**: the external service answered.
- **Emulator**: Firebase emulators; other services faked.
- **Mock**: unit tests with an in-memory store and faked network calls.
- **Simulated**: a request signed on this computer, standing in for the service.
- **Production**: a read-only request to the live site.
- **Blocked**: not run.

## Razorpay

Run on this computer (Auth emulator, local file store) with a `rzp_test_` key. No real money.

| # | Check | Class | Result |
|---|---|---|---|
| 1 | Plans and prices come from the server | Real checkout | ₹149 Starter shown and charged |
| 2 | Create an order | Real | Razorpay reports ₹149.00 INR, paid |
| 3 | Order ownership | Real order, local server | Another account was refused, even with a valid signature |
| 4 | Amount and currency | Real | Order and payment both 14900 INR, captured. A webhook with the wrong amount grants nothing (Mock) |
| 5 | Checkout signature | Real | Accepted and pass granted. A forged signature was refused |
| 6 | Signed webhook | Simulated | Accepted; a wrong secret got 400 |
| 7 | Repeated webhook | Simulated | Marked duplicate, nothing added |
| 8 | One entitlement only | Real and Simulated | One pass after checkout plus two `payment.captured` |
| 9 | Payment failure | Real | A wrong test code was refused and nothing was granted. A second try on the same order succeeded |
| 10 | Refund | Real | Refunded from the Admin procedure; Razorpay shows one refund, `processed`. A second request was a duplicate |
| 11 | Entitlement reversal | Real | 30 credits and 50 sends became 15 and 25. Later `refund.processed` and `payment.captured` changed nothing (Simulated) |
| 12 | Balances and usage | Real purchase | Unused credits and sends carried into the second pass. Use of a send is covered by Mock tests only |
| - | Webhook sent by Razorpay | **Blocked** | Razorpay cannot reach `localhost`. Needs a public HTTPS URL |

Two things seen on the way:

- The first refund was refused by Razorpay because the test balance (₹146.02 after fees) was below ₹149. The app showed that reason and changed nothing. The same can happen live: keep enough balance to refund.
- Netbanking could not be finished in the test browser, which blocks the bank's popup. Card payment was used.

## OpenRouter

`OPENROUTER_API_KEY` is empty in `.env` and no key is stored in the admin vault.

| # | Feature | Real model | What Mock tests cover |
|---|---|---|---|
| 1 | Resume generation | Blocked | Credit taken once, given back on failure |
| 2 | Resume improvement | Blocked | Credit gate, output checks |
| 3 | Resume tailoring | Blocked | Draft, grounding, review of changes, refund on failure |
| 4 | Cover letter | Blocked | Credit and error handling |
| 5 | Interview questions | Blocked | Structured output, refund on failure |
| 6 | Answer feedback | Blocked | Attempt limit, structured output |
| 7 | Career roadmap | Blocked | Structured output, refund on failure |
| 8 | Career assistant | Blocked | One credit per 10 messages, links removed, unknown job ids dropped |

Not verified with a real model: valid output, no invented history, dates or qualifications, real cost figures, and real timeout and provider-failure behaviour. Timeouts, fallback models and the circuit breaker are Mock tested.

**Personal data sent to the model.** Email addresses and phone numbers are now replaced with placeholders before any model call and put back in the reply. Names, employers and education are still sent, because the features write about them.

## AI procedures

All model calls go through one function, which logs usage, applies quotas and the 30-day spend limit, and uses a timeout.

| Procedure | Needs a credit | Uses a credit | Refunded on failure | In the UI |
|---|---|---|---|---|
| `ai.generateFullResume` | Yes | 1 per build | Yes | Resume builder, Targeting |
| `ai.analyzeResume` | Yes | 1 | Yes | CV studio |
| `ai.analyzeJobDescription` | Yes | 1 | Yes | CV studio |
| `ai.matchResumeToJob` | Yes | 1 | Yes | CV studio |
| `ai.optimizeResume` | Yes | 1 | Yes | CV studio |
| `ai.generateCoverLetter` | Yes | 1 | Yes | CV studio |
| `ai.calculateScore` | Yes | **No** | - | CV studio |
| `jobs.explain` | Yes | **No** | - | Job page |
| `career.createRoadmap` | Yes | 1 | Yes | Career gaps |
| `interview.start` | Yes | 1 | Yes | Interview practice |
| `interview.answer` | No | No (attempts are limited) | - | Interview practice |
| `assistant.send` | Yes, per block | 1 per 10 messages | Yes, when the block's first message fails | Assistant |
| `applications.draft` | First draft | 1 (Auto Apply pays in sends instead) | Yes | Application page |
| `applications.writeEmail` | No | No | - | Application page |
| `cv.write` | No | No (same CV is not rewritten) | - | CV page |
| `hiring.analyze` | No | No | - | Hiring posts |
| `resume.parse` | No | No (guests: 3 a day) | - | Upload |

`ai.submitEvaluation` calls no model. All procedures above are used by a screen.

Removed as unused: `ai.generateSuggestions`, `improveBullets`, `improveSummary`, `improveProjectBullets`, `generateLinkedInAbout`, `atsAudit`, `generateInterviewQuestions`, `generateRecruiterOutreach`. They could spend model money without a credit.

`calculateScore` and `jobs.explain` were left as they were: charging for them is a pricing decision.

## Gmail

All 12 steps are **blocked** against Google. Mock and Emulator tests cover the code with a fake Gmail.

| # | Step | Stand-in coverage |
|---|---|---|
| 1-2 | Connect, show the account | State used once and bound to the person who started; send permission required; token stored encrypted |
| 3-5 | Activate test mode, hiring post, prepare email | Mock and Emulator journeys |
| 6 | CV attachment | PDF attached, asserted in the Emulator journey. Not looked at in a real inbox |
| 7 | Approval | Review delay, cancel, pause |
| 8 | Send only to the test mailbox | Safe mode sends only to the connected address |
| 9-10 | Message id and tracker | Recorded only after Gmail accepts; a recording failure is not reported as a failed send |
| 11 | No second send | Item can be claimed once; unclear outcomes are never resent |
| 12 | Disconnected or expired access | Connection marked expired, sending paused; disconnect revokes and deletes the token |

No email was sent to anyone.

## Defects found and fixed

Each has a test in `server/m5.test.ts`.

1. Contact details were sent to the AI provider.
2. The guest parsing limit was kept in memory, so restarts, extra servers and parallel calls passed it.
3. Eight unused AI endpoints were callable.
4. A double submit could run the same paid AI action twice and charge twice.
5. Refunding an ended pass could take days and credits from the running pass.
6. Manual follow-up emails worked without a pass and while sending was switched off.
7. A follow-up with an unclear outcome could be sent again.
8. Hiring-post analysis ignored an API key saved in the admin vault.
9. The two scheduled functions never loaded the vault, and job refresh lacked the key to open it.
10. Admin could save a plain-http service address, sending keys unencrypted.

## Account security

| Item | Finding | Class |
|---|---|---|
| Suspended account | Refused on signed-in, admin and `ai.*` procedures, read from the database each request. Export and deletion stay open | Mock |
| Deletion | Revokes Gmail, removes uploads and owned records; payment records stay without name or email | Mock and Emulator |
| User ownership | Isolation tests pass; another account could not claim a payment | Mock, Emulator, Real order |
| Logs | Tokens and keys are redacted by the logger. Real production logs not read | Mock |
| Rate limits | Counted in memory on each server instance | Code reading |

## Still open

- A retry after a success whose reply was lost charges again. Fixing it needs a request id from the browser.
- The free daily quota is checked, then used, without a lock.
- A signed-out or deleted session token stays valid for up to an hour (revocation is not checked).
- A crash between taking a credit and finishing leaves it taken.
- A checkout is granted on a valid signature; it relies on Razorpay capturing payments automatically.
- Follow-up emails do not use up a pass send.
- An admin can point the AI address at any `https` host, which then receives the key.
- The FAQ allows a refund after up to 2 credits; the Refund Policy says before any credit is used. Choose one.

## Checks

| Command | Result |
|---|---|
| `npm run check` | Pass |
| `npm test` | 703 passed in 62 files (687 before) |
| `npm run test:integration` | 19 passed (Emulator) |
| `npm run build` | Pass |
| `npm run build:functions` | Pass |

## To unblock

1. `OPENROUTER_API_KEY` with a low spend limit, in `.env`, plus `LOCAL_AI=true`.
2. A Google Web OAuth client (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), a `TOKEN_ENCRYPTION_KEY`, a test Google account on the consent screen, and a mailbox you own for the recipient.
3. A public HTTPS URL for the test webhook, registered in Razorpay test mode with `payment.captured`, `payment.failed` and `refund.processed`.
