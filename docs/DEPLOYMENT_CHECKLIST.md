# Deployment checklist

Nothing here has been run. No deploy of this version has been made or checked.

## Before the first deploy

- [ ] Confirm the Firebase project. The repo (`.firebaserc`, `vercel.json`, the security policy) uses `hexacv`.
- [ ] Firebase project `hexacv` is on the Blaze plan and has a budget alert.
- [ ] Firestore exists in `asia-south1`.
- [ ] Email/password and Google sign-in are on; `www.hexacv.online` is an authorised domain.
- [ ] The seven secrets are set ([ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md)).
- [ ] Cloud Storage is enabled (uploaded CVs).
- [ ] Gmail API, consent screen and Web client are set up; `GOOGLE_CLIENT_ID` is in `functions.env` ([GMAIL_OAUTH_SETUP.md](GMAIL_OAUTH_SETUP.md)).
- [ ] Vercel has the `VITE_` variables. Vercel is on Pro if you will charge.
- [ ] Privacy, Terms and Refund pages reviewed by a lawyer; support email set.
- [ ] `npm run check`, `npm test`, `npm run test:integration`, `npm run build` and `npm run build:functions` pass.
- [ ] Domain auto-renew is on (`hexacv.online` expires 2027-01-13).

## Deploy, in this order

1. Database rules (deny all browser access) and indexes:

```powershell
npx firebase-tools deploy --only firestore,storage
```

2. The server and the two scheduled functions (job refresh and Auto Apply):

```powershell
npx firebase-tools deploy --only functions
```

3. Check the server directly:

```powershell
curl.exe https://asia-south1-hexacv.cloudfunctions.net/api/api/health
```

4. Merge to `main` (this starts the Vercel build), only after step 3 answers `{"ok":true}`. `vercel.json` sends `/api` to the function.

## Our own browser (fills employers' forms)

Deployed apart from the server, and off until an admin picks "Ours first" under Auto Apply.

1. Once: create the identity `hexa-browser` in the Google project, with no roles.
2. Deploy the server first. It gives out the jobs.
3. `firebase deploy --config firebase.browser.json --only functions --project hexacv`
4. Check it opens Chrome on Google Cloud, with one fill and no send, before picking "Ours first".

Practice forms: `npx vitest run server/practiceForms.test.ts`. Live forms, never submitted: `npx tsx scripts/own-browser-test.mts`.

## Verify after deploy

- [ ] `https://www.hexacv.online/api/health` answers 200.
- [ ] `/robots.txt`, `/sitemap.xml` and `/pricing` show their own content.
- [ ] Sign up, sign in with Google, upload a CV, search jobs, save one.
- [ ] Jobs appear within an hour (or press **Refresh now** in Admin).
- [ ] A test-mode payment turns the pass on; the Razorpay webhook shows 200; a refund from Admin turns it off.
- [ ] `/admin?tab=health` shows no failing check.
- [ ] `/admin?tab=seo` shows every page passing.
- [ ] Account settings: download data, then delete a throwaway account.
- [ ] With a real model: make a learning plan, an interview set with feedback and an assistant chat, and check each spends the expected credit. Try **Pause AI** once.
- [ ] **Visitor IP.** Rate limits use it, and the number of proxies in front is assumed to be 2. Send 25 requests to `/api/runtime-error` from one network, then one from another: only the first network should get 429. If both do, set `TRUST_PROXY_HOPS` in `functions.env` and redeploy. The function URL can also be called directly, bypassing Vercel.
- [ ] Function logs show no resume text, tokens or keys.

- [ ] In Test mode: connect Gmail, activate with one hiring post, close the browser, and check the email arrives in your own inbox once. Only this proves it works with the laptop off.

## Back up and recover

Turn on Firestore point-in-time recovery, or schedule exports, before real users arrive. Neither is set up.

## Roll back

- Website: Vercel, Deployments, promote the previous one.
- Server: check out the previous commit and deploy functions again.
- AI misbehaving or costly: Admin, AI cost, **Pause AI**.
- Emails misbehaving: Admin, Auto Apply, switch it off. Nothing more is prepared or sent.
- Payments misbehaving: in Razorpay, deactivate the API key. Checkout then fails and no pass can be turned on.

## The old Render service

It is suspended and nothing here points to it. Its Postgres database was not touched. Export anything you need before deleting it.
