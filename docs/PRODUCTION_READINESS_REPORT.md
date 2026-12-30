# Production readiness

30 December 2026. **Not ready to release `main`.** Nothing was deployed for this report.

## Act now

1. **`hexacv.online` expires on 12 January 2027 (23:59 UTC)**, 13 days from this report (public domain record). Turn on auto-renew or renew it.
2. **The live site is older than `main`.** It offers Free and one Pro pass at ₹299; `main` offers four passes from ₹149. None of the recent work, or the fixes in [Milestone 5](MILESTONE_5_REAL_INTEGRATION_REPORT.md), is live. Which commit is live was not established.
3. **Two Firebase projects are in play.** The repo and the live function use `hexacv`. The service account key supplied for local use belongs to `hexacv-97e83`, where the function address answers 404. Confirm which is real before any deploy.

## Checked on the live site (read only)

| Check | Result |
|---|---|
| `www.hexacv.online` and `/pricing` | 200 |
| `/api/health` through Vercel | 200, so forwarding works |
| Function address in `hexacv`, `/api/health` | 200 |
| Unsigned call to the Razorpay webhook | 400 invalid signature, so a webhook secret is set |
| Public plan list | Free and Pro ₹299 only |

Not established: whether live Razorpay keys are test or live.

## Configuration

| Item | In the repo | In the real console |
|---|---|---|
| Firebase project | `hexacv` | Function answers; settings not opened |
| Firestore location | `asia-south1` | Not checked |
| Firestore and Storage rules | Deny all browser access | Not checked that these are deployed |
| Cloud Storage | Used for uploaded CVs | Not checked |
| Cloud Functions | `asia-south1`, Node 22, up to 5 instances | Version not checked |
| Vercel `/api` forwarding | To the `hexacv` function | Works (above) |
| Google OAuth | Client id and redirect in `functions.env` | Consent screen and verification not checked |
| Razorpay webhook | `/api/webhooks/razorpay` | Secret set; subscribed events not checked |
| Secret Manager | Seven secrets declared | Not opened |
| Job refresh | Every 60 minutes | Not checked that it runs |
| Auto Apply | Every 5 minutes | Not checked that it runs |
| Backups | **None configured** | Point-in-time recovery not checked |

## Missing on this computer

Empty in `.env`: `OPENROUTER_API_KEY`, `FIREBASE_PROJECT_ID`, the `VITE_FIREBASE_*` values, `RAPIDAPI_KEY`, `CRON_SECRET`, `VITE_SUPPORT_EMAIL`. Absent: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`.

## Release gates

| Gate | State |
|---|---|
| Type check, unit, emulator tests, both builds | Pass |
| Payments with Razorpay test mode | Pass, except webhook delivery by Razorpay |
| AI features with a real model | **Not run** |
| Gmail connect and send with a real account | **Not run** |
| Google verification for `gmail.send` | Not checked |
| Backups | **Missing** |
| Budget alert, legal review, support email | Not confirmed |

## Order of work

1. Renew the domain.
2. Settle the Firebase project.
3. Provide the AI key and Google test setup, and run the blocked checks.
4. Turn on Firestore point-in-time recovery.
5. Deploy by [the checklist](DEPLOYMENT_CHECKLIST.md): functions first, then the website. Its line saying nothing has been deployed is out of date: a version is live.
