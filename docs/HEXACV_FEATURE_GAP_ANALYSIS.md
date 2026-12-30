# HexaCV feature gap analysis

30 December 2026, `main` at `c2d45be`. Read from the code; nothing was rebuilt.

## Read this first

1. **Nothing has been proven against a real AI model, Gmail account or completed Razorpay payment, and nothing is deployed.** More features do not change that.
2. **The older `/dashboard/*` tools show percentage scores** with verdicts such as "Strong Resume" (CV review, job match, optimizer, job description analyzer, cover letter). The newer screens deliberately avoid them. This conflicts with the "no misleading ATS scores" rule.
3. **The parks' listings are read from their web pages** without reviewed terms or written permission.
4. **The DPDP Rules' main duties start on 13 May 2027**, according to secondary guides ([Enactia](https://enactia.com/india-dpdp-act/), [Univate](https://univate.in/dpdp-rules-2025-compliance-timeline/)). Get legal advice, including on their log retention rule and HexaCV's account deletion.

## Status key

**Done** implemented and tested with stand-ins or emulators · **Unverified** implemented, never run against the real service · **Partial** · **Missing** · **No** not recommended · **Partner** needs an external agreement

## What works, what only works with mocks

| Works (tested locally or on emulators) | Only proven with stand-ins | Needs outside approval or setup |
|---|---|---|
| Sign-in, profile, CV build and upload, PDF and DOCX export, job search and save, tracker, export and deletion, admin | All AI, Gmail sending, Razorpay checkout | Google verification of the Gmail scope, Razorpay KYC, legal review |

Broken items found earlier (B1 to B6) are fixed. See [the audit](COMPLETE_WORKFLOW_AUDIT.md).

## Every requested area

| Area | Feature | Status |
|---|---|---|
| Workspace | Home with one next step | Done |
| Workspace | Eight-group navigation | Partial: five tabs plus career tools |
| Profile | Roles, skills, places, work mode, level, pay floor, employment type | Done |
| Profile | History, education, projects, certifications, languages | Partial: in the CV, not the profile |
| Profile | Completeness, availability, notice period | Missing |
| Resume | Scratch, upload, versions, compare, restore, job copies | Done |
| Resume | Custom sections, reorder, live preview | Done |
| Resume | Templates, typography and spacing controls | Partial: one template |
| Resume | AI improvements and tailoring with approval, cover letters | Unverified |
| Resume | Named diagnostic checks | Partial: mixed with percentage scores |
| Resume | PDF, DOCX export | Done |
| Resume | Plain text export; translation | Missing |
| Jobs | Greenhouse, Lever, parks; de-duplication, expiry, source health | Done |
| Jobs | JSearch | Unverified |
| Jobs | Ashby, Himalayas | Missing |
| Jobs | Adzuna | Partner: licence needed behind a login |
| Jobs | Remotive | No: its terms forbid use to collect sign-ups |
| Jobs | Workable, SmartRecruiters | Partner: no terms found that allow aggregation |
| Jobs | Naukri, Indeed, LinkedIn | Partner: no self-serve licensed job data found |
| Jobs | USAJOBS | No: US federal jobs, outside the target market |
| Jobs | Broken-link and suspicious-listing checks | Missing |
| Jobs | Filters: city, work mode, early career, years, posted date, states pay | Done. Salary range and employment type: Missing |
| Recommendations | Explained, no percentage; skills held and missing | Done |
| Recommendations | Dismiss, not interested, report, alerts | Missing |
| Tracker | Stages, notes, follow-up and interview dates, search, statistics | Done |
| Tracker | Contacts, communication history, referrals | Missing |
| Tracker | Kanban, spreadsheet export, sorting | Missing |
| Extension | Save job, previewed autofill | Missing |
| Interview | One question at a time, feedback, history (9 topics) | Unverified |
| Interview | Other categories, follow-ups, weak-question replay, progress | Missing |
| Interview | Voice, video, transcription | Missing |
| Interview | Live help during a real interview | No |
| Learning | Gaps, 30/60/90-day roadmap, progress | Unverified |
| Learning | Skill importance, projects, exercises | Partial |
| Company research | | Missing |
| Salary insights | | Missing: too few listings publish pay to say anything reliable (not yet measured) |
| Hiring snapshot | From collected listings, labelled as such | Done |
| Networking CRM | | Missing |
| Portfolio with public sharing | | Missing |
| Notifications | Centre, email, preferences | Missing: reminders are on screen only |
| AI layer | See [architecture](HEXACV_MASTER_ARCHITECTURE.md#ai-layer) | Partial |
| Admin | Users, jobs, payments, AI cost, Auto Apply, health, SEO, support, audit | Done. Duplicate and dead-link monitoring Missing |
| Analytics | Consented web analytics | Partial: no funnel or data-quality measures |
| Accessibility | Keyboard and reduced motion in places | Partial: no WCAG 2.2 AA audit |
| Localisation | Indian cities, INR, phone, international locations | Partial |

## Priorities (RICE)

Score = Reach × Impact × Confidence ÷ Effort. Reach is 1 to 10, Impact 0.25 to 3, Confidence 0 to 1, Effort in engineer-weeks. **These are engineering estimates. There is no user data behind them yet**, so treat close scores as ties.

| Rank | Work | R | I | C | E | Score | Value to the person | Running cost | Security and privacy | Depends on |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Prove real AI, Gmail and Razorpay | 10 | 3 | 1.0 | 1.5 | 20.0 | The product actually works | Low test cost | Secrets handling | Owner's keys and accounts |
| 2 | Replace percentage scores with named checks | 6 | 2 | 0.9 | 1 | 10.8 | No false promise | None | None | None |
| 3 | Data protection readiness (notice, consent, retention) | 10 | 2 | 0.8 | 2 | 8.0 | Trust; legal duty | Low | High importance | Legal advice |
| 4 | Dismiss, not interested, report listing | 8 | 1 | 0.8 | 1 | 6.4 | Cleaner recommendations | None | Report abuse limits | None |
| 4 | Named CV checks: dates, contact, repetition, readability | 8 | 2 | 0.8 | 2 | 6.4 | Concrete fixes | None | None | Rank 2 |
| 6 | Ashby source | 7 | 1 | 0.8 | 1 | 5.6 | More startup roles | Low | None | Terms check |
| 6 | Dead-link and suspicious-listing checks | 8 | 2 | 0.7 | 2 | 5.6 | Avoids wasted and unsafe applications | Low | Safe URL fetching | None |
| 8 | Funnel and data-quality measures | 10 | 1 | 0.8 | 1.5 | 5.3 | Decides what to fix next | None | No personal content | Consent |
| 9 | Plain text export | 3 | 0.5 | 1.0 | 0.3 | 5.0 | Pasting into forms | None | None | None |
| 10 | Salary-range and employment-type filters | 6 | 0.5 | 0.8 | 0.5 | 4.8 | Faster search | None | None | None |
| 10 | Interview categories, rubrics, progress, replay | 6 | 2 | 0.8 | 2 | 4.8 | Real practice value | AI per use | Answers are private | Rank 1 |
| 12 | Tracker spreadsheet export | 3 | 0.5 | 0.9 | 0.3 | 4.5 | Ownership of data | None | Formula injection | None |
| 13 | WCAG 2.2 AA audit and fixes | 10 | 1 | 0.8 | 2 | 4.0 | Usable by more people | None | None | None |
| 14 | Job alerts and notifications | 8 | 2 | 0.8 | 4 | 3.2 | Brings people back with a reason | Email service | Unsubscribe, quiet hours | Email provider |
| 14 | Himalayas source | 4 | 1 | 0.8 | 1 | 3.2 | Remote roles | Free key | None | Attribution |
| 16 | Profile completeness and extra fields | 8 | 1 | 0.7 | 2 | 2.8 | Better matching | None | More personal data | None |
| 17 | Interview follow-up questions | 5 | 1 | 0.7 | 1.5 | 2.3 | Closer to a real interview | AI per use | None | Rank 10 |
| 18 | Company pages from our listings | 6 | 1 | 0.7 | 2 | 2.1 | Context before applying | Low | No scraped reviews | None |
| 19 | Contacts and communication log | 5 | 1 | 0.7 | 2 | 1.8 | Fewer dropped follow-ups | None | Other people's data | Export and deletion |
| 20 | More templates and spacing controls | 7 | 1 | 0.7 | 3 | 1.6 | Choice | None | None | None |
| 21 | Kanban view | 4 | 0.5 | 0.7 | 1.5 | 0.9 | Preference | None | None | None |
| 22 | Chrome extension | 5 | 2 | 0.6 | 8 | 0.8 | Less retyping | Store upkeep | High: reads job pages | Store review, per-site testing |
| 22 | Salary insights | 5 | 1 | 0.3 | 2 | 0.8 | Negotiation context | Data licence likely | None | A lawful data source |
| 24 | Voice practice | 4 | 1 | 0.5 | 4 | 0.5 | Speaking practice | Transcription | Voice recordings | Consent |
| 24 | Public portfolio | 3 | 1 | 0.5 | 3 | 0.5 | Shareable proof | Hosting | Public data, revocation | None |
| 26 | Translation | 2 | 0.5 | 0.5 | 2 | 0.3 | International applications | AI per use | None | Human review |
