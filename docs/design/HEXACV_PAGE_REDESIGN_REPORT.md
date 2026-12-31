# HexaCV page redesign report

What changed on each page and why. Pictures are in [HEXACV_VISUAL_QA_REPORT.md](HEXACV_VISUAL_QA_REPORT.md).
No page or capability was invented, and no server code changed.

## Wireframes

```text
LANDING                                   FIND JOBS, 1360px and up
[logo]   links        Sign in [Join now]  Filters | 351 jobs [sort] | Job details
Promise              +----------------+   City    | [card] fit      | [Prepare] [Site] [Save]
[Start] [Features]   | product, mint  |   Mode    | [card] reason   | Why it fits, or doesn't
---------------------+----------------+   Posted  | [card]          | At a glance
Find   |   Tailor   |  Follow through     Phone: search, Filters button, cards, own job page
text  / product   (alternating rows)
four steps, try the workspace, plans      MY CV
questions, closing action, footer         [1 Edit      | 2 Tailor     | 3 Review   ]
                                          tools of this step
ASSISTANT                                 saved CVs | next for this CV | CV sheet, parts filled
mark, question, starters | chats
answer, job cards        | what it reads  APPLICATIONS
[ask                 >]                   tabs, search
                                          role + next action | stage | applied | interview | follow-up
```

## Public pages

| Page | Decision |
|---|---|
| Landing | Product beside the promise. Find, Tailor, Follow through strip. Six rows, each a real app component with labelled example data. Hard-coded listing counts and three generic sections removed |
| Feature pages (seven) | Same opening, product panel and rows, so each reads as part of one site |
| Comparison pages | Same frame and table style; claims unchanged |
| Pricing | Plans and prices still come from the server. States that a pass does not renew |
| Sign in, register | Form on the right, three facts and the climbing line on the left; form only on a phone |
| Hiring snapshot, guides, CV examples, contact, policies | New type, colour and header. Policy wording untouched |

## App

| Page | Decision |
|---|---|
| Frame | Five main places and a Career growth group. On a phone: Home, Jobs, Tracker, My CV, More |
| Setup | Where the landing page's main button leads. Four steps in one bar, one question at a time, and beside it what the answer changes. Applying yourself is offered before Auto Apply |
| Home | One dark card for the next Auto Apply step, then the closest jobs with their reasons |
| Find Jobs, For you, Saved | One card everywhere. **Good fit**, **Some gaps** or **More information needed**, always with evidence. Skills held come first, missing ones are dashed |
| Job details | Actions, why it fits, facts, description. "Not stated" is shown, not hidden. On a phone the main action stays in reach |
| My CV | Seven separate tools became three steps: Edit, Tailor, Review. The step list says which parts of the CV are filled, not a score |
| CV editor | Ticks on filled sections, and Continue to the next one |
| CV tools | Your line beside the suggestion. The job description survives a change of CV |
| Assistant | HexaCV mark, six starters, listing cards, Copy, Ask again, and a list of what it reads |
| Interview practice | Grouped topics, numbered questions, feedback in three parts. Says it cannot predict a real interview |
| Skill gaps, career profile | Counted progress, such as 4 of 5 parts, and what each part is for |
| Applications | Next action on every row, follow-up date in the row. Says that Auto Apply sends email and never submits a website form |
| Auto Apply | Restyled only. Limits, consent steps and pause are unchanged |
| Settings, plan and billing, payment results | Restyled; server amounts and wording rules unchanged |
| Admin (11 sections) | Same tokens, larger touch targets, tables that fit a phone. Permissions unchanged |

## Chrome extension 0.2.0

Two-step setup, the current site, **Fill this form**, **Save this job to HexaCV**, then what was filled and what
is left, with reasons. Permissions are still `activeTab`, `storage` and `scripting`. It runs only when pressed, never
submits, never fills a password, identity number or consent box, never replaces an answer and does not touch
CAPTCHAs. The list of supported sites was removed because none has been tested.

## Asked for, and not built

| Request | Reason |
|---|---|
| Template gallery | Not in this round. Four tested designs were added later; see the final QA report |
| Match percentage, ATS score | Not measured by anything real |
| Testimonials, user counts, press logos | None are verified |
| Employment-type filter, CV name in the tracker list, per-session interview role | Need server changes, which this visual work excludes |
