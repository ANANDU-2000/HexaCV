# HexaCV beside Jobright: design audit

31 December 2026, branch `feature/hexacv-complete-brand-redesign`, starting from `main` at `c3984ab`.

Jobright was seen on its **public pages only**, on 30 December 2026. Its dashboard, job list, tracker and other
screens behind sign-in were not seen, and nothing here describes them. Page notes and links are in
[JOBRIGHT_DESIGN_RESEARCH.md](JOBRIGHT_DESIGN_RESEARCH.md).

Most of the redesign reached `main` in pull request 24. "Done now" below is what this branch adds.

## Comparison

| Design area | Jobright approach, public pages | HexaCV on `main` | Required improvement |
|---|---|---|---|
| Navigation | One bar with menus and a black action | Public bar; app side bar; five phone tabs | None found |
| Homepage | Product picture beside the promise, evidence rows, steps, questions | Same order, with working HexaCV parts and labelled examples | Opening text did not stagger and scroll movement did nothing visible. Done now |
| Dashboard | Not seen | Next step, CV, jobs, tracker | None found |
| Job discovery | Marketing pages show match cards with percentages | List beside details, fit in words with a reason | Saved jobs had no search, filter or sort. Done now |
| Resume builder | Edit, Tailor, Review; gallery of templates | Same three steps; one design | A choice of working designs. Done now: four |
| AI assistant | Chat card with example questions and job cards | Starters, answer, listing cards, retry | None found |
| Applications | Not seen; marketing states the person submits | Stages, follow-up, next action, search | Sorting, and a way to retry a failed load. Done now |
| Interview preparation | Practice, company, guidance strip | Question, answer, feedback, progress | A list of weak answers to try again. Done now |
| Branding | Bird mascot, bright green, laurel badges | HexaPath mark, deep green, own drawings | Mark missing from page loading, error page and sign-in; no `favicon.svg` in the brand folder. Done now |
| Animations | Scroll reveals, ticker, carousels | One-time line drawings; no ticker | Design change, page loading and list entrance. Done now |

## Route audit

Every route comes from `client/src/App.tsx`. "Existing" and "Quality" describe `main` before this branch.
Quality: **Good** means nothing to fix was found. **Fair** means something useful was missing.

Checks: **9W** no sideways overflow at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px, with one main heading,
named controls and measured text contrast. **K** main actions done by keyboard or scripted clicks at 1440 and 390px.
**Earlier** means checked for pull request 24 and not again now, because this branch does not change it.

| Route | Page | Existing | Quality | Jobright reference | Missing design | Missing interaction | Responsive issue | Accessibility issue | Status | Verified |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | Landing | Yes | Fair | Home | None | Stagger, scroll movement | None | None | Fixed | 9W; dark at 1440 and 390 |
| `/pricing` | Pricing | Yes | Good | None studied | None | None | None | None | Unchanged | 9W |
| Seven feature pages, such as `/ai-resume-builder` | Feature | Yes | Good | Resume builder, matcher | None | None | None | None | FAQ wording updated | 9W on one; same layout |
| `/guides/remote-jobs-india` | Guide | Yes | Good | None | None | None | None | None | Unchanged | 9W |
| Four `/vs/…` pages | Comparison | Yes | Good | None | None | None | None | None | Unchanged | Earlier |
| `/resume-examples/:country/:role` | CV example | Yes | Good | None | None | None | None | None | Unchanged | 9W on one |
| `/contact`, `/terms`, `/privacy`, `/refund`, `/cookies` | Text pages | Yes | Good | None | None | None | None | None | Unchanged | 9W |
| `/login`, `/register` | Sign in | Yes | Fair | None seen | Illustration; logo out of line; line behind text | Show password | None | None | Fixed | 9W, K |
| `/onboarding` | Setup | Yes | Good | None seen | None | None | None | None | Unchanged | K at 390; widths earlier |
| `/dashboard`, `/dashboard/*` | Home, settings, billing | Yes | Good | Not seen | None | None | None | None | Unchanged | 9W |
| `/jobs`, `/jobs/:id` | Find Jobs, details | Yes | Good | AI job match | None | Card hover lift | None | None | Improved | 9W |
| `/jobs/add` | Add a hiring post | Yes | Good | None | None | None | None | None | Unchanged | 9W |
| `/recommended` | For you | Yes | Good | AI job match | None | None | None | None | Unchanged | 9W |
| `/saved` | Saved | Yes | Fair | Not seen | Controls | Search, filter, sort | None | None | Fixed | 9W, K |
| `/market` | Hiring snapshot | Yes | Good | None | None | None | None | None | Unchanged | 9W |
| `/cv` | My CV and six tools | Yes | Good | Resume builder | None | None | None | Links nested in buttons | Fixed | 9W, K |
| `/cv/view` | CV page | Yes | Fair | Resume templates | Design choice | Change design | None | None | Fixed | 9W, K |
| `/cv/versions` | Versions | Yes | Good | None | None | None | None | Same nested links | Fixed | 9W |
| `/builder` with a CV | CV editor | Yes | Fair | Resume templates | Design choice | Change and undo design | None | None | Fixed | 9W, K |
| `/builder/upload`, `/scratch`, `/ai`, `/linkedin`, `/target`, `/review-draft` | Start a CV | Yes | Good | None | None | None | None | None | Unchanged | 9W; upload K |
| `/applications` | Tracker | Yes | Fair | Not seen | Sort control | Sort, retry | None | None | Fixed | 9W, K |
| `/applications/:id` | One application | Yes | Fair | AI job apply | CV design was not carried over | None | None | None | Fixed | 9W |
| `/apply/new` | Prepare an application | Yes | Good | AI job apply | None | None | None | None | Unchanged | 9W, K |
| `/auto-apply` | Auto Apply | Yes | Good | AI job apply | None | None | None | None | Uses the CV's design | 9W |
| `/interview` | Interview practice | Yes | Fair | Interview | Weak answers | Try again from a list | None | None | Fixed | 9W, K |
| `/gaps`, `/profile` | Skill gaps, Career profile | Yes | Good | None | None | None | None | None | Unchanged | 9W; gaps K |
| `/assistant` | Assistant | Yes | Good | Orion | None | None | None | None | Unchanged | 9W, K |
| `/billing/success`, `/billing/failed` | Payment result | Partial | Fair | None | Signed-out and failed-check states | Retry | None | None | Fixed | 9W, K |
| `/admin` | Admin, 11 tabs | Yes | Good | None | None | None | None | None | Brand loading mark | 9W |
| `/404` and unknown | Not found | Yes | Good | None | None | None | None | None | Unchanged | 9W |

## Choices that differ from the reference or the brief

- **No percentages.** Fit is given in words with evidence.
- **Four designs, no more.** Each has a tested PDF and Word file. All are one column of real text.
- **Figtree stays.** It is already in use, its round shapes sit well with the drawn wordmark, and it covers the weights
  needed in one file. Inter, Manrope, Plus Jakarta Sans and Geist were considered on their known traits only; no
  rendered side-by-side was made.
- **No proof numbers or testimonials.** HexaCV has none that are verified.
