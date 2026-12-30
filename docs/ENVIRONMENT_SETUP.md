# Environment setup

Never commit `.env` or a service account key. Anything starting `VITE_` ends up in the browser.

## Services

| Service | Used for | What you need | Cost note |
|---|---|---|---|
| Firebase project `hexacv` | Sign-in, Firestore, Cloud Functions | Blaze plan, a budget alert | Pay as you go |
| Vercel | The website, `/api` forwarding | Project linked to the repo | Hobby is for non-commercial use; charging users needs Pro |
| OpenRouter | AI drafts and checks | API key | Per token; capped by `AI_DAILY_SPEND_CEILING_USD` |
| Razorpay | The paid passes | Test keys now, KYC before live keys | Per transaction |
| RapidAPI (JSearch) | Extra job listings, optional | A new key (rotate any key that was ever shown) | Free tier is small; a monthly limit is set in Admin |
| Google Analytics 4, Search Console | Traffic and search | Measurement ID, site verification | Free |

Greenhouse and Lever company boards need no key.

## Vercel (public values)

| Variable | Value |
|---|---|
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase console, Project settings, Your apps |
| `VITE_SUPPORT_EMAIL` | The address customers write to. Without it the site says it is not published yet |
| `VITE_GA_MEASUREMENT_ID` | `G-...`. Optional; see [ANALYTICS.md](ANALYTICS.md) |
| `VITE_GSC_VERIFICATION` | Only if Search Console is not verified by DNS |

Leave `VITE_API_URL` unset: the site calls `/api` on its own domain.

## Server secrets (Firebase Secret Manager)

You type these yourself. All seven must exist before a deploy.

```powershell
npx firebase-tools login
```

```powershell
npx firebase-tools functions:secrets:set OPENROUTER_API_KEY
```

```powershell
npx firebase-tools functions:secrets:set RAZORPAY_KEY_ID
```

```powershell
npx firebase-tools functions:secrets:set RAZORPAY_KEY_SECRET
```

```powershell
npx firebase-tools functions:secrets:set RAZORPAY_WEBHOOK_SECRET
```

```powershell
npx firebase-tools functions:secrets:set RAPIDAPI_KEY
```

```powershell
npx firebase-tools functions:secrets:set GOOGLE_CLIENT_SECRET
```

```powershell
npx firebase-tools functions:secrets:set TOKEN_ENCRYPTION_KEY
```

The last two are for Gmail sending: see [GMAIL_OAUTH_SETUP.md](GMAIL_OAUTH_SETUP.md).

A changed secret takes effect at the next deploy of the functions.

## Server settings (not secret)

`functions.env` in the repo root is copied into the deploy: AI pause, spend ceiling, daily quotas, default model, `RAZORPAY_LIVE`. Edit it and redeploy.

`TRUST_PROXY_HOPS` is optional; see the deployment checklist. Admin rights are not a variable (below).

## Admin access

An admin is a Firebase account with the claim `role: "admin"`.

1. Sign in to the site once with Google, so the email is verified.
2. In the Firebase console, Project settings, Service accounts, create a key. Save the file **outside** the project folder.
3. Put its path in `.env` as `GOOGLE_APPLICATION_CREDENTIALS`, with `FIREBASE_PROJECT_ID=hexacv`.
4. Run:

```powershell
npm run admin:grant -- you@example.com
```

5. Sign out and in again, then open `/admin`.

After the first one, admins can make others admin from `/admin?tab=users`. The last admin cannot be demoted or deleted.

## Razorpay

1. In the dashboard, stay in **Test mode** and create API keys.
2. Add a webhook: `https://www.hexacv.online/api/webhooks/razorpay`, with a secret you choose.
3. Events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`.
4. Keep automatic capture on.
5. Prices and limits default to Free (2 credits a month), Starter ₹149 for 7 days, Pro ₹499 for 30 days, Pro Plus ₹999 for 30 days (`shared/plans.ts`). To change them without a deploy, create the Firestore document `config/plans` with only the fields you want to change, for example `{ "pro": { "pricePaise": 49900, "days": 30, "credits": 60 }, "free": { "creditsPerMonth": 2 } }`.
6. Going live: in Live mode, add `https://www.hexacv.online` under Account & Settings, Websites (approval takes 24 to 48 hours, and the new site with its policy pages must be online first). Then finish any KYC, set live keys as secrets, set `RAZORPAY_LIVE=true` in `functions.env`, recreate the webhook in live mode, redeploy.
7. Refunds are paid from your Razorpay balance, which starts as each payment less its fee. If Admin says the balance is too small, add funds in Razorpay or wait for more payments.

## Search

1. Verify `www.hexacv.online` in Search Console (a DNS record is simplest).
2. Submit `https://www.hexacv.online/sitemap.xml`.
3. Check keyword volumes there and in Keyword Planner. The page phrases were chosen without volume data.

## Local development

No real accounts, data, money or AI calls. See the [README](../README.md).
