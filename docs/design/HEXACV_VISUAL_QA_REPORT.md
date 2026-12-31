# HexaCV visual QA report

First round. The second is in [HEXACV_FINAL_DESIGN_QA_REPORT.md](HEXACV_FINAL_DESIGN_QA_REPORT.md); four CV designs now exist.

30 December 2026, branch `design/premium-brand-foundation`, compared with `main` at `04c28e8`.

## Results

| Check | Result |
|---|---|
| `npm run check` | Passed |
| `npm test` | 711 passed, 64 files |
| `npm run test:integration` (Firebase emulators, stand-in services) | 19 passed, 2 files |
| `npm run build` | Passed, 44 prerendered pages |
| `npm run build:functions` | Passed |
| Every screen below at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px | No sideways overflow |
| One main heading and landmark; controls and fields named | No failures |
| Text contrast, measured by script | No failures |
| Browser console | No errors from the app |
| Dark landing page at 1440 and 390px | No overflow, no low contrast |
| Extension, 18 checks on a local form | Passed |

Measurements ran in Chrome with test accounts and a local server. After the nine-width run, small fixes were
made to admin control sizes, the CV tools and the extension, and those screens were measured again at 1440 and
390px. Setup and the comparison pages were redesigned last and measured at all nine widths. All five commands
above were run after the final code change.

## Interactions tried, at 1440 and 390px

| Area | What was done |
|---|---|
| Setup | Signed out: upload, draft kept, sent to log in. Signed in: all four steps, missing answers stopped, Back, role and city saved to the profile |
| CV editor | Previous and Continue through sections, saved state |
| My CV | Edit, Tailor and Review; delete, keep, undo; switching CV keeps the pasted job description |
| Suggestions | Compared and copied, including very long unbroken words |
| Assistant | Answer, listing card, copy, failure and retry, new chat |
| Interview | Start, answer, feedback, jump between questions, new set |
| Skill gaps | Comparison and results |
| Tracker | Stage change, next action, follow-up date |
| Dialog | Focus held inside, Escape, focus returned |
| Extension | First setup, fill, second run changes nothing, blocked pages |

The extension fills name, phone, LinkedIn, website, notice period and cover note. It kept an email already
typed, left password, Aadhaar, consent and unknown fields alone, ignored a hidden trap field, and did not submit.

## Before and after

Each picture shows before and after at 1440 and 390px.

| Screen, before and after | Address |
|---|---|
| [Landing](qa-brand/landing.webp) | `/` |
| [Pricing](qa-brand/pricing.webp) | `/pricing` |
| [Search landing pages](qa-brand/seo.webp) | `/ai-resume-builder` and six like it |
| [Remote jobs guide](qa-brand/guide.webp) | `/guides/remote-jobs-india` |
| [CV example](qa-brand/example.webp) | `/resume-examples/:country/:role` |
| [Contact](qa-brand/contact.webp) | `/contact` |
| [Terms](qa-brand/terms.webp) | `/terms` |
| [Privacy](qa-brand/privacy.webp) | `/privacy` |
| [Refund](qa-brand/refund.webp) | `/refund` |
| [Cookies](qa-brand/cookies.webp) | `/cookies` |
| [Not found](qa-brand/notfound.webp) | any unknown address |
| [Sign in](qa-brand/login.webp) | `/login` |
| [Register](qa-brand/register.webp) | `/register` |
| [Setup, step 1](qa-brand/onboarding-1.webp) | `/onboarding` |
| [Setup, step 2, signed out](qa-brand/onboarding-guest.webp) | `/onboarding` |
| [Setup, step 2](qa-brand/onboarding-2.webp) | `/onboarding` |
| [Setup, step 3](qa-brand/onboarding-3.webp) | `/onboarding` |
| [Setup, step 4](qa-brand/onboarding-4.webp) | `/onboarding` |
| [Comparison pages](qa-brand/compare.webp) | `/vs/arya` and three like it |
| [Target role](qa-brand/target.webp) | `/builder/target` |
| [Check what was read](qa-brand/review.webp) | `/builder/review-draft` |
| [Upload a CV](qa-brand/upload.webp) | `/builder/upload` |
| [After upload](qa-brand/after-upload.webp) | `/builder/upload` |
| [Write a CV](qa-brand/scratch.webp) | `/builder/scratch` |
| [Write with AI](qa-brand/ai.webp) | `/builder/ai` |
| [From LinkedIn](qa-brand/linkedin.webp) | `/builder/linkedin` |
| [Home, new account](qa-brand/home-new.webp) | `/dashboard` |
| [Home, with a CV](qa-brand/home.webp) | `/dashboard` |
| [Career profile](qa-brand/profile.webp) | `/profile` |
| [My CV](qa-brand/cv.webp) | `/cv` |
| [My CV, empty](qa-brand/cv-empty.webp) | `/cv` |
| [CV view](qa-brand/cvview.webp) | `/cv/view?id=` |
| [CV editor](qa-brand/editor.webp) | `/builder?id=` |
| [Versions and comparison](qa-brand/versions.webp) | `/cv/versions` |
| [ATS check](qa-brand/ats.webp) | `/dashboard/ats` |
| [CV review](qa-brand/analyzer.webp) | `/dashboard/analyzer` |
| [Read a job description](qa-brand/jd.webp) | `/dashboard/jd-analyzer` |
| [Match a CV to a job](qa-brand/matcher.webp) | `/dashboard/matcher` |
| [Improve a CV for a job](qa-brand/optimizer.webp) | `/dashboard/optimizer` |
| [Cover letter](qa-brand/cover.webp) | `/dashboard/cover-letter` |
| [Find Jobs, signed out](qa-brand/pubjobs.webp) | `/jobs` |
| [Find Jobs, signed in](qa-brand/jobs.webp) | `/jobs` |
| [Job details](qa-brand/job.webp) | `/jobs/:id` |
| [For you](qa-brand/recommended.webp) | `/recommended` |
| [Saved](qa-brand/saved.webp) | `/saved` |
| [Add a hiring post](qa-brand/addjob.webp) | `/jobs/add` |
| [Hiring snapshot](qa-brand/market.webp) | `/market` |
| [Applications](qa-brand/applications.webp) | `/applications` |
| [Applications, empty](qa-brand/apps-empty.webp) | `/applications` |
| [Prepare an application](qa-brand/newapp.webp) | `/apply/new` |
| [One application](qa-brand/application.webp) | `/applications/:id` |
| [Interview practice](qa-brand/interview.webp) | `/interview` |
| [Skill gaps](qa-brand/gaps.webp) | `/gaps` |
| [Assistant](qa-brand/assistant.webp) | `/assistant` |
| [Auto Apply](qa-brand/auto.webp) | `/auto-apply` |
| [Settings](qa-brand/settings.webp) | `/dashboard/settings` |
| [Plan and billing](qa-brand/billing.webp) | `/dashboard/billing` |
| [Payment received](qa-brand/paid.webp) | `/billing/success` |
| [Payment failed](qa-brand/failed.webp) | `/billing/failed` |
| [Admin: Overview](qa-brand/admin-overview.webp) | `/admin?tab=overview` |
| [Admin: Users](qa-brand/admin-users.webp) | `/admin?tab=users` |
| [Admin: Jobs and sources](qa-brand/admin-jobs.webp) | `/admin?tab=jobs` |
| [Admin: Applications and email](qa-brand/admin-autoApply.webp) | `/admin?tab=autoApply` |
| [Admin: Payments](qa-brand/admin-payments.webp) | `/admin?tab=payments` |
| [Admin: AI cost](qa-brand/admin-ai.webp) | `/admin?tab=ai` |
| [Admin: SEO](qa-brand/admin-seo.webp) | `/admin?tab=seo` |
| [Admin: Support](qa-brand/admin-support.webp) | `/admin?tab=support` |
| [Admin: System health](qa-brand/admin-health.webp) | `/admin?tab=health` |
| [Admin: Audit log](qa-brand/admin-audit.webp) | `/admin?tab=audit` |
| [Admin: Config and keys](qa-brand/admin-config.webp) | `/admin?tab=config` |

More states:

- [Filled in, desktop](qa-brand/filled-in-states-desktop.webp) and [phone](qa-brand/filled-in-states-phone.webp): assistant, interview, skill gaps, suggestions
- [Extension](qa-brand/extension.webp): setup, second step, ready, after filling, blocked page
- [Landing page, dark](qa-brand/landing-dark.webp)

About the pictures: "before" for job details comes from an earlier design PR, not from `main` itself.
The seven feature pages share one layout and the four comparison pages another; one of each was captured. Full-page phone captures show the bottom tabs part-way down; on a phone they stay at the
bottom. Names, addresses and answers are test data. Pictures show the top of long pages.

## Problems found and fixed

| Problem | Was it there before? |
|---|---|
| "1,950+" listings claim written into the page | Yes |
| Link to `/career-gaps`, which does not exist | Yes |
| 61 uses of type styles that were never defined | Yes |
| CV tools cleared the pasted job description when the CV list loaded or the CV changed | Yes |
| Extension filled hidden trap fields | Yes |
| Setup asked for a full name that was never saved; it is now shown as text | Yes |
| Two main headings on the CV tools; delete dialog did not hold focus | Yes |
| Assistant wider than a phone once a job card appeared | No, found during this work |
| Suggestions with long words overflowed between 768 and 1280px | No, found during this work |

## Not tested

- A real AI provider, Gmail, Outlook or Razorpay. AI answers were a local stand-in.
- The extension installed in Chrome, or on any real employer or applicant-tracking site. The browser's
  extension functions were simulated, so no site is listed as supported.
- Safari, Firefox, a real phone, or a screen reader.
- The production site. Nothing was deployed.

## Known limits

- One CV template exists, so there is no template gallery.
- Job search has no employment-type filter; the server does not offer one.
- The tracker list does not show the CV used, because the list request does not return it. It is on the application page.
- Interview role and years come from the profile and are not chosen per session.
- The dark theme covers the landing page only, as before.
- Extension text uses the system font.
- Small inline links, such as titles in the tracker, are 24px high; buttons and tabs are 44px on touch, except
  the tracker's "All" tab, which is 42px wide.
- No trademark search has been done for the logo.
