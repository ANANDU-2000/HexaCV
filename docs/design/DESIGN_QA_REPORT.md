# Design QA report

> Replaced on 30 December 2026 by [HEXACV_VISUAL_QA_REPORT.md](HEXACV_VISUAL_QA_REPORT.md). Kept for its history.

30 December 2026, branch `feat/design-system`, from `main` at `08d8b4d`.

Plan: [design system](HEXACV_DESIGN_SYSTEM.md), [wireframes](PAGE_WIREFRAMES.md), [motion](INTERACTION_AND_MOTION_SPEC.md), [Refero ledger](REFERO_RESEARCH_LEDGER.md).

## Result

All 63 page states below were rebuilt and opened in Chrome at nine widths: 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920.

| Check | Result |
|---|---|
| Sideways scroll, all pages, nine widths | None |
| One main heading, headings in order | All pages |
| Every button, link and field has a name | All pages |
| Text contrast (4.5:1, or 3:1 for large text), measured | No failures, light theme; also five public pages in the dark theme |
| Touch targets of 44px on phones | All, except the email link printed inside the CV sheet |
| Text under 12px | Only inside the CV sheet, which is a scaled-down page |
| Browser errors while capturing | None |
| Dialog by keyboard (interview set): focus stays in, Escape closes, focus returns | Pass at 1280 and 390 |
| Browser journeys | 16 of 16 |
| CV tools with a result shown | Review, read a job, match, improve and cover letter |
| Unit tests | 664 of 664 |
| Integration tests (Firebase emulators) | 19 of 19 |
| Type check, app build, functions build | Pass |

The job details pane scrolls on its own beside the list from 1024px. That is intended.

## Completion matrix

Each name opens its picture: before and after, at 1440 and 390.

- **Browser-tested**: opened in Chrome with the app running.
- **Responsive-tested**: measured at all nine widths.
- **Accessibility-reviewed**: headings, names, labels, contrast and target size measured by script. Keyboard use was tried on Home and one dialog, not on every page. No screen reader was used.

| Page | Route | Researched | Wireframed | Designed | Implemented | Browser-tested | Responsive-tested | Accessibility-reviewed |
|---|---|---|---|---|---|---|---|---|
| [Landing](qa/landing.webp) | `/` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Pricing](qa/pricing.webp) | `/pricing` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Search landing pages](qa/seo.webp) | `/ai-resume-builder and six like it` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Remote jobs guide](qa/guide.webp) | `/guides/remote-jobs-india` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [CV example](qa/example.webp) | `/resume-examples/:country/:role` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Contact](qa/contact.webp) | `/contact` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Terms](qa/terms.webp) | `/terms` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Privacy](qa/privacy.webp) | `/privacy` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Refund](qa/refund.webp) | `/refund` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Cookies](qa/cookies.webp) | `/cookies` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Not found](qa/notfound.webp) | `any unknown address` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Sign in](qa/login.webp) | `/login` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Register](qa/register.webp) | `/register` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Target role](qa/target.webp) | `/builder/target` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Check what was read](qa/review.webp) | `/builder/review-draft` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Upload a CV](qa/upload.webp) | `/builder/upload` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [After upload](qa/after-upload.webp) | `/builder/upload` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Write a CV](qa/scratch.webp) | `/builder/scratch` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Write with AI](qa/ai.webp) | `/builder/ai` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [From LinkedIn](qa/linkedin.webp) | `/builder/linkedin` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Home, new account](qa/home-new.webp) | `/dashboard` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Home, with a CV](qa/home.webp) | `/dashboard` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Career profile](qa/profile.webp) | `/profile` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [My CV](qa/cv.webp) | `/cv` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [My CV, empty](qa/cv-empty.webp) | `/cv` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [CV view](qa/cvview.webp) | `/cv/view?id=` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [CV editor](qa/editor.webp) | `/builder?id=` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Versions and comparison](qa/versions.webp) | `/cv/versions` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [ATS check](qa/ats.webp) | `/dashboard/ats` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [CV review](qa/analyzer.webp) | `/dashboard/analyzer` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Read a job description](qa/jd.webp) | `/dashboard/jd-analyzer` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Match a CV to a job](qa/matcher.webp) | `/dashboard/matcher` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Improve a CV for a job](qa/optimizer.webp) | `/dashboard/optimizer` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Cover letter](qa/cover.webp) | `/dashboard/cover-letter` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Find Jobs, signed out](qa/pubjobs.webp) | `/jobs` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Find Jobs, signed in](qa/jobs.webp) | `/jobs` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Job details](qa/job.webp) | `/jobs/:id` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [For you](qa/recommended.webp) | `/recommended` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Saved](qa/saved.webp) | `/saved` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Add a hiring post](qa/addjob.webp) | `/jobs/add` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Hiring snapshot](qa/market.webp) | `/market` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Applications](qa/applications.webp) | `/applications` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Applications, empty](qa/apps-empty.webp) | `/applications` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Prepare an application](qa/newapp.webp) | `/apply/new` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [One application](qa/application.webp) | `/applications/:id` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Interview practice](qa/interview.webp) | `/interview` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Skill gaps](qa/gaps.webp) | `/gaps` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Assistant](qa/assistant.webp) | `/assistant` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Auto Apply](qa/auto.webp) | `/auto-apply` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Settings](qa/settings.webp) | `/dashboard/settings` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Plan and billing](qa/billing.webp) | `/dashboard/billing` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Payment received](qa/paid.webp) | `/billing/success` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Payment failed](qa/failed.webp) | `/billing/failed` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Overview](qa/admin-overview.webp) | `/admin?tab=overview` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Users](qa/admin-users.webp) | `/admin?tab=users` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Jobs and sources](qa/admin-jobs.webp) | `/admin?tab=jobs` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Applications and email](qa/admin-autoApply.webp) | `/admin?tab=autoApply` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Payments](qa/admin-payments.webp) | `/admin?tab=payments` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: AI cost](qa/admin-ai.webp) | `/admin?tab=ai` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: SEO](qa/admin-seo.webp) | `/admin?tab=seo` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Support](qa/admin-support.webp) | `/admin?tab=support` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: System health](qa/admin-health.webp) | `/admin?tab=health` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| [Admin: Audit log](qa/admin-audit.webp) | `/admin?tab=audit` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |

The seven search landing pages share one layout; `/ai-resume-builder` was the one captured and measured.

About the pictures:

- CV view, CV editor, CV example and Check what was read show "after" only. No usable "before" was captured.
- "Before" pictures of job pages were taken with no listings loaded, so they look emptier than the old design did in use.
- In full-length phone captures the bottom tabs appear part-way down. On a phone they stay at the bottom.
- Names and emails are test data.

## Faults found and fixed on the way

| Where | Fault |
|---|---|
| CV editor | Skills, technologies and bullet points dropped a comma or new line as it was typed |
| Write a CV | Started with React and Node.js already filled in as the person's skills |
| CV editor | The "End date" label controlled the "I work here now" box |
| Write with AI | An error said a template was used when none was |
| Improve a CV | Choosing one section was impossible: it always stayed on the whole CV |
| Cover letter | "Done editing" threw the edits away, and Copy took the original |
| Cover letter | When no letter was written, an empty sheet was shown with Edit and Copy |
| CV tools | Four tools used a credit without saying so, and the balance did not update |
| Interview, assistant, job sources | Deleting used the browser's own pop-up; now the app's dialog |

## Not verified

- Real AI, Gmail sending and Razorpay. A stand-in AI and test accounts were used; no payment was made.
- Auto Apply while running was viewed with a changed server answer in the browser, not a real queue.
- Admin tables for payments, support and the audit log were seen empty only.
- Safari, Firefox, real phones and screen readers.

## Open question for the owner

The home page FAQ says a full refund is available "if you have used no more than 2 of its credits". The Refund Policy says only before any credit is used. Neither was changed.
