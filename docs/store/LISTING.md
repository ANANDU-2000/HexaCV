# Store forms for the HexaCV extension

Copy each answer into the matching box. Both stores take the same zip: `node scripts/pack-extension.mjs` makes `dist/hexacv-extension-<version>.zip`.

Everything here describes version 0.3.2, where the person presses Submit. If the extension ever presses it, change this text, the pictures and the privacy page first.

## Same for both stores

**Name** (from the zip): HexaCV: fill job applications

**Short description** (from the zip): Opens the jobs you picked in HexaCV and fills each form. You check it and press Submit yourself.

**Category:** in Chrome, the closest under Productivity (Workflow and planning). In Edge, Productivity.

**Language:** English

**Website:** https://www.hexacv.online

**Privacy policy:** https://www.hexacv.online/privacy

**Description:**

> Typing the same details into every job form takes time. HexaCV fills them for you, and you stay in control.
>
> HOW IT WORKS
> 1. Pick your jobs on HexaCV and press Start.
> 2. Each job opens in turn. The form is filled from your saved answers and your CV is added.
> 3. Questions it can't answer are marked for you.
> 4. You check it and press Submit. The next job opens when you are ready.
>
> You can also open a company's job form yourself and press Fill this form. That works without a HexaCV account.
>
> WHAT IT NEVER DOES
> - It never presses Submit, Apply or Next.
> - It never fills passwords, one-time codes, card numbers or ID numbers.
> - It never changes a box you have already filled.
> - It never fills forms on LinkedIn, Naukri, Indeed and similar job sites.
>
> WHERE IT WORKS
> Company career pages with ordinary forms, including many that use Greenhouse, Lever, Ashby and Workable. Some sites ask you to sign in first. You do that yourself, and the form is filled after.
>
> YOUR DETAILS
> Your job list and CV stay in the browser's memory until it closes. Details you type in the extension stay in your browser. The full policy is at hexacv.online/privacy.
>
> Starting a list of jobs needs a HexaCV account. Daily limits depend on your plan.

**Single purpose:**

> Fill job application forms with the person's own saved details and CV, when they ask. The person checks each form and submits it.

**Why each permission is needed:**

| Permission | Answer |
|---|---|
| activeTab | Fills the form on the page the person is looking at, after they press Fill this form. |
| scripting | Puts the form-filling script into that page. All the scripts are inside the extension. |
| storage | Keeps the details the person typed in the extension, the list of jobs they started and where they are in it. |
| Host access `https://*/*` (optional) | Companies keep job forms on their own websites, so the addresses can't be listed ahead of time. It is not asked for at install. The person is asked once, when they first press Start. Only the tab opened for their list is used, and a page is filled only on the job's own site or a known form provider. Anywhere else the person must press Fill this page. |
| Host access hexacv.online | Takes the list of jobs from the person's HexaCV page when they press Start, and tells that page which ones they submitted. |

**Remote code:** No, I am not using remote code.

**Data use:** tick what covers these. The names may differ a little between the stores.
- Personally identifiable information: name, email, phone, address, and the CV.
- Website content: the questions on the job form, and the answers the person gave there.

Leave the others unticked: health, financial and payment, sign-in details, personal messages, location, web history, user activity.

**Statements to certify:** all three are true. Data is not sold to others, is not used for anything apart from filling job forms, and is not used for credit or lending.

## Pictures (`docs/store/images/`)

| File | Chrome | Edge |
|---|---|---|
| `1-form-filled.png` to `4-fill-the-form.png`, 1280x800 | Screenshots, in this order | Screenshots, in this order |
| `small-tile-440x280.png` | Small promo tile | Small promotional tile |
| `large-tile-1400x560.png` | Marquee promo tile | Large promotional tile |
| `edge-logo-300x300.png` | Not needed, the icon is in the zip | Extension logo |

The person and the company in them are made up.

## Only for Edge

**Search terms:** job application, autofill, fill job form, resume, CV, job search India, career

**Markets:** India, or all. **Visibility:** Public.

## Note for the reviewer (both stores)

> No account is needed to test the main feature. Open any company job form, for example one on Greenhouse or Lever. Click the HexaCV icon, enter a name and an email, press Continue and Finish setup, then press Fill this form. Empty boxes that match are filled. Nothing is submitted.
>
> Starting a list of jobs needs a HexaCV account with a CV. The browser then asks for access to company sites, once.

## Steps for the owner

1. Chrome: open the Chrome Web Store developer dashboard, accept the terms and pay the one-time fee. The developer email can't be changed later.
2. Edge: open Microsoft Partner Center with a personal Microsoft account and join the Edge program. Microsoft lists no fee.
3. In each one choose to add a new item and upload the zip.
4. Copy the answers above, add the pictures and press Submit for review.
5. Chrome says review usually takes a few days and can take a few weeks. Edge says up to seven business days.
6. When it is public, send Claude the store link. It goes in `shared/fastApply.ts` as `FAST_APPLY_URL`, and the site then offers the extension.
