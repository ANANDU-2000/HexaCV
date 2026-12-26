# Analytics and search setup

Google Analytics 4 runs only when `VITE_GA_MEASUREMENT_ID` is set **and** the
visitor accepts the banner. Without the id there is no banner and no tracking.
Code: `client/src/lib/analytics.ts`.

## Events

| Event | When | Sent with |
|---|---|---|
| `page_view` | Each screen. Record ids and searches are removed from the address | path |
| `sign_up_start` | Sign-up form sent or Google chosen on the sign-up page | method |
| `sign_up` / `login` | Account created / signed in | method |
| `cv_upload` | A CV file, pasted text or LinkedIn text is read | method (paste only) |
| `profile_saved` | Career profile saved | |
| `job_search` | Jobs page opened or filters changed | has_query, city, work_mode, early_career, tech_only |
| `job_view` | A job is opened | |
| `job_save` | A job is saved | |
| `application_created` | An application is started | |
| `application_applied` | The person marks it applied | |
| `ai_generate` | An AI action finishes | kind |
| `begin_checkout` | The payment window is about to open | value, currency |
| `purchase` | The server has verified the payment | transaction_id, value, currency |

There is no autofill event because autofill is not built.

Limits: visitors who decline are not counted, and a payment confirmed only by the
Razorpay webhook (browser closed before returning) records no `purchase`. Use the
order records, not Analytics, for money.

## Setting it up

1. In Google Analytics, create a property and a web data stream for
   `https://www.hexacv.online`. Copy the measurement id (`G-...`).
2. In that stream's **Enhanced measurement** settings, turn off "Page changes
   based on browser history events" (the site sends its own page views) and
   "Form interactions".
3. Set `VITE_GA_MEASUREMENT_ID` in Vercel and redeploy.
4. Mark `sign_up`, `application_created` and `purchase` as key events.

## Search Console

1. Add `hexacv.online` as a domain property and verify it with the DNS record
   Google gives. (Or add a URL property and set `VITE_GSC_VERIFICATION` to the
   token from the HTML tag method.)
2. Submit `https://www.hexacv.online/sitemap.xml`.

## Search phrases

One phrase per page; the copy is in `client/src/lib/marketing.ts`. **Search
volumes have not been checked.** Check them in Google Keyword Planner, then
watch the queries each page gets in Search Console and adjust titles.

| Page | Main phrase | Also |
|---|---|---|
| `/` | AI job search assistant India | job application assistant |
| `/ai-resume-builder` | AI resume builder | resume maker online India |
| `/ats-resume-checker` | ATS resume checker | ATS check free |
| `/resume-for-freshers` | resume builder for freshers | ATS resume format for freshers |
| `/software-engineer-resume` | software engineer fresher resume | developer resume India |
| `/resume-tailoring` | tailor resume to job description | resume job match |
| `/cover-letter-generator` | cover letter generator | cover letter for freshers |
| `/job-application-tracker` | job application tracker | track job applications |
| `/guides/remote-jobs-india` | remote jobs for freshers India | entry level remote developer jobs |
