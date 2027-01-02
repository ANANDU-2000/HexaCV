# HexaCV browser extension (Chrome and Edge, Manifest V3)

Two ways to use it:

- **Fast Apply:** press **Start** on HexaCV. Each job opens in turn, the form is filled from your saved answers and your CV is added. You check it and press Submit, and the next job opens.
- **Fill this form:** fills the page you are on with the details saved in the extension.

The extension never submits an application. Auto Apply, which sends emails from your Gmail, is separate.

## What it does and doesn't do
- Runs only after you press Fill this form or Start. Permissions are `activeTab`, `storage` and `scripting`. Fast Apply asks once, when you first start it, to work on company pages.
- Fast Apply fills only the tab it opened, and only on the job's own site or a known form site. Anywhere else it asks first.
- Nothing runs on LinkedIn, Naukri, Indeed and similar job sites.
- The job list, answers and CV from HexaCV stay in memory and are gone when the browser closes.
- When you say a job is submitted, the answers that can be used again go to your HexaCV account. Private ones, and ones about that company only, are never kept or sent.
- Never presses Submit, Apply or Next.
- Never changes a field that already has a value, and leaves fields the page hides alone.
- Never fills passwords, one-time codes, CAPTCHAs, cards, Aadhaar, PAN or passport numbers.
- Lists what it left for you: choices, file uploads, private fields and questions it doesn't know.
- Details you type in the extension stay in this browser. It can't read your HexaCV account: the HexaCV page hands it the list when you press Start.

## Where it works
It matches fields by their labels, so it can work on any page with ordinary labelled fields.

Fast Apply was tried on live company forms on 1 January 2027 with a made-up person. Nothing was submitted.

| Form | Result |
| --- | --- |
| Greenhouse, also inside a company's own page | Filled, CV added |
| Lever | Filled, CV added |
| Ashby | Filled, CV added |
| Workable | Filled, CV added |
| SmartRecruiters | Not checked: the site blocked the test browser |
| SAP SuccessFactors (Deloitte and others), and sites that ask for an account first | Opens the job and asks the person to sign in. Nothing is typed on the sign-in page. Filling after sign-in is not checked |

`npx tsx scripts/fast-apply-test.mts jobs.json` runs that check again. It never presses Submit.

## Publish it
`node scripts/pack-extension.mjs` makes the one file both stores take. The words, pictures and answers for the store forms are in `docs/store/`.

## Try it
1. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and pick this `extension/` folder.
3. For local testing, set **HexaCV address** to `http://127.0.0.1:3100` under **Edit details**.
