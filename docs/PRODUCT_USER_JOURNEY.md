# Product user journey

30 December 2026, branch `fix/workflow-audit`. How HexaCV is meant to work end to end, as the code does it. Routes, procedures and collections are listed in [COMPLETE_WORKFLOW_AUDIT.md](COMPLETE_WORKFLOW_AUDIT.md).

## The path

```
Visitor → Register → CV → Career profile → Home
                                             ├─ Find Jobs → Save → Prepare → Track
                                             ├─ Auto Apply (off until turned on)
                                             └─ Career tools: gaps, roadmap, interview, assistant
```

Home shows one next step at a time: add a CV, then fill in the career profile, then (optionally) set up Auto Apply.

| Stage | What the person does | Route | What is kept |
|---|---|---|---|
| Visit | Reads the landing page, pricing, `/market`; searches jobs without signing in | `/`, `/pricing`, `/market`, `/jobs` | Nothing but an anonymous guest visit |
| Guest CV | Builds or uploads up to 3 drafts | `/builder` | In that browser only |
| Sign in | Email or Google. Guest drafts move into the account; only the ones that upload leave the device | `/register`, `/login` | `users`, `resumes` |
| CV | Upload, start from scratch or edit; save; export PDF or DOCX | `/cv`, `/builder`, `/cv/view` | `resumes`, `resumeHistory` |
| Profile | Target roles, skills, places, work mode, level. All optional | `/profile` | `careerProfiles` |
| Jobs | Search, filter, save | `/jobs`, `/saved`, `/recommended` | `savedJobs` |
| Match | Sees which listed skills the CV has and which it does not. No match percentage | `/jobs/:id`, `/gaps` | `roadmaps` |
| Prepare | One application per job: tailored changes and cover letter to accept or reject. The original CV is unchanged | `/applications/:id` | `applications` |
| Apply and track | Applies on the employer's site, then records status, notes and dates | `/applications` | `applications` |
| Auto Apply | Connects Gmail, chooses a CV and limits, gives consent. Test mode sends to the person's own inbox | `/auto-apply` | `automationRules`, `automationQueue`, `gmailConnections` |
| Pay | Picks a pass; only a server-confirmed payment turns it on | `/pricing`, `/dashboard/billing` | `paymentOrders`, `subscriptions`, `creditBalances` |
| Leave | Downloads their data or deletes the account | `/dashboard/settings` | A tombstone in `deletedAccounts` |

## Passes

Defaults from `shared/plans.ts`. A `config/plans` document overrides them.

| Plan | Price | Days | Credits | Auto Apply emails |
|---|---|---|---|---|
| Free | ₹0 | each month | 2 | none |
| Starter | ₹149 | 7 | 15 | 25 (5 a day) |
| Pro | ₹499 | 30 | 60 | 100 (10 a day) |
| Pro Plus | ₹999 | 30 | 120 | 200 (20 a day) |

Passes do not renew by themselves.

## Application statuses

Preparing → Ready to apply → Applied → Replied → Interview → Offer, or Not selected, or Withdrawn. A saved job is not an application; it lives in `/saved`.

## When something fails

| Failure | What the person sees |
|---|---|
| CV save fails | "Not saved" in the editor; the edit stays on screen and leaving the page warns |
| CV list fails to load | "Your CVs didn't load" with a way to retry. Never "No CV yet" |
| AI writes nothing usable | A message, and the credit is returned |
| Gmail gives no clear answer | The email is marked unclear and is not sent again automatically |
| Signed out or session gone | A prompt to log in; no account data shown |
