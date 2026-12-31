# Page wireframes

> Replaced on 30 December 2026 by [HEXACV_PAGE_REDESIGN_REPORT.md](HEXACV_PAGE_REDESIGN_REPORT.md). Kept for its history.

Written before any page was changed. Each existing page has a specification; dialogs, tabs and states belong to
the page that owns them, so nothing here is an invented page. The layout frames and components are defined in
[HEXACV_DESIGN_SYSTEM.md](HEXACV_DESIGN_SYSTEM.md). "Data dependencies" were read from the source, not from memory.

## Inventory notes

- The brief lists 71 design items. HexaCV has the routes below. The rest are states (session expired, empty search),
  dialogs (delete account, connect Gmail) or tabs (admin sections), and are covered inside their page.
- HexaCV has no notifications centre, no separate FAQ or About page and no company research page. None was added.
- `/builder/review-draft` is reachable by address but no page links to it.

## Drawings

One drawing per layout. The specifications below say which page uses which.

### Landing, desktop

```text
[HexaCV]      Product  Features  How it works  Pricing  Resources      Sign in  [Get Started Free]

                              Every Career Move.
                          One Intelligent Workspace.
            Build a stronger resume, discover relevant opportunities, prepare for
                  interviews and organise your career journey with HexaCV.
                      [Get Started Free]   [Explore HexaCV]

      +--------------------------------------------------------------------------+
      |  Home | Find Jobs | CV | Interview                          Example data |
      |  sidebar  |  the real interface for the chosen tab                       |
      +--------------------------------------------------------------------------+

 Six tools that share          |  Tell it once. Your profile feeds the CV, the matching,
 what you've told them         |  the assistant and the tracker.
 --------------------------------------------------------------------------------
 Heading and explanation       |  working demonstration          (CV, wide)
 --------------------------------------------------------------------------------
 demonstration                 |  Heading and explanation        (jobs, mirrored)
 --------------------------------------------------------------------------------
 How it works       1 ----------- 2 ----------- 3 -----------
 Pricing            Free  | Starter | Pro | Pro Plus             (columns, one ruled box)
 Questions          +  question rows in two thirds
 ################################################################################
 #  Black band:  one line, one white button                                      #
 #  Footer: brand left, links right                                              #
```

### Landing, phone

```text
[HexaCV]                 [menu]
Every Career Move.
One Intelligent
Workspace.
copy
[Get Started Free          ]
[Explore HexaCV            ]
[ Home | Find Jobs | CV | I>]
[ product view, phone shape ]
sections stack: words, then demonstration
```

### Sign in

```text
DESKTOP                                             PHONE
[HexaCV]                                            [HexaCV]
 wash panel             |   Welcome back            Welcome back
 What your account      |   [Continue with Google]  [Continue with Google]
 keeps: rows            |   -------- or --------    ------ or ------
                        |   Email    [        ]     Email    [      ]
                        |   Password [        ]     Password [      ]
                        |   [Log in           ]     [Log in         ]
                        |   Continue as guest       Continue as guest
```

### Ledger frame: settings, billing, profile, versions, Auto Apply

```text
DESKTOP                                             PHONE
Page title                                          Page title
One line on what it does                            One line
-------------------------------------------         ------------------
Section name     |  fields or rows                  Section name
why it matters   |  [action]                        why it matters
-------------------------------------------         fields or rows
Section name     |  label ............ value        [action          ]
why it matters   |  label ............ value        ------------------
```

### Work and aside: Home

```text
DESKTOP                                             PHONE
Wednesday, 30 December                              Home
Home                                                next step
-----------------------------------  Your CV        [Action        ]
Next: what to do        [Action   ]  [sheet] name   ------------------
Why it helps                         [Open]         Waiting on you
-----------------------------------                 row             >
Waiting on you                  2    Career tools   row             >
row ...................... [Open]    Assistant   >  ------------------
row ...................... [Open]    Interview   >  Your CV
Where things stand                   Skill gaps  >  Career tools
Preparing 3   Sent 1   Interviews 0  Profile     >  [Home Jobs Apps CV Settings]
```

### Work and aside: one application

```text
DESKTOP                                             PHONE
< All applications                                  < All applications
React Engineer                    Stage [Preparing] React Engineer
Company Two                                         Stage [Preparing   v]
-----------------------------------  Facts          Next step
Next step             [One action ]  Place          [One action     ]
-----------------------------------  Pay            ------------------
Your CV for this job   [sheet]       Contact        Your CV
Email or answers                     Interview date Email
History                              Reminder       Facts, contact, reminder
                                                    History
```

### List and detail: Find Jobs

```text
DESKTOP                                             PHONE, LIST          PHONE, JOB
Find Jobs            [Add a hiring post]            Find Jobs            < Find Jobs
All   For you   Saved                               All For you Saved    Title
[search                 ] City Mode Date  Tech      [search       ]      Company, place
120 jobs   Sort                                     [Filters 2]  120     [Prepare and apply]
+------------------+----------------------------+   Title                [Save]
| Title        [s] | Title                      |   Company, place       facts
| Company, place   | [Prepare and apply] [Save] |   why it fits     [s]  description
| why it fits      | Place .......... Kochi     |   ------------------
|------------------| Pay ............ stated    |   FILTER SHEET, from the bottom
| Title        [s] | Your fit, in words         |   groups; [Clear] [Show 120 jobs]
+------------------+----------------------------+
```

### Applications

```text
DESKTOP                                             PHONE
Applications         [Add a job from elsewhere]     Applications
All 3  To submit 3  Scheduled 0  Sent 0  Replies 0  All 3  To submit 3 >
Job / company        Next            Updated Stage  React Engineer
React Engineer       Finish it       Today   [v]    Company Two
Company Two                                         Next: finish it
-------------------------------------------------   Stage [Preparing v]
```

### Desk: CV editor and writing tools

```text
DESKTOP                                             PHONE
< Back   Asha Rao's CV   Saved     [Download PDF]   < Back        Saved
Contact details            v  |  wash               [ Edit | Preview ]
  Name [    ] Title [    ]    |   +-----------+     Contact details   v
Summary                    >  |   | CV sheet  |      Name [         ]
Skills                     >  |   | (paper)   |     Summary           >
Experience                 >  |   +-----------+     [Download PDF    ]
```

### My CV

```text
DESKTOP                                             PHONE
My CV                     [New CV] [Upload a CV]    My CV
wash: [sheet] [sheet] [sheet]                       [New CV] [Upload]
       name    name    name                         [sheet] name  [Open]
Tools for a CV                                      Tools for a CV
Match to a job          >  | ATS check          >   Match to a job     >
Cover letter            >  | Versions           >   ATS check          >
```

### Interview practice

```text
DESKTOP                                             PHONE
Interview practice                                  Interview practice
Topic [Python v] [New set of 5 (1 credit)]          Topic [Python     v]
-----------------------------------  Past sets      [New set of 5 (1 credit)]
Question 2 of 5                      Python, 3 of 5 Question 2 of 5
How would you ... ? (large)          React, done    How would you ... ?
[ your answer                     ]                 [ your answer     ]
Only you can see it  [Get feedback]                 [Get feedback     ]
What worked / What to add                           feedback, then past sets
```

### Assistant

```text
DESKTOP, 720px column                               PHONE
Career assistant            Chat [New chat v]       Career assistant
        Which roles suit my skills?  (dark, right)  Chat [New chat v]
Answer as plain text                                messages
From: your profile, 12 listings                     [ question        ] [Send]
[ Ask about your career               ] [Send]      [Home Jobs Apps CV Settings]
```

### Admin

```text
DESKTOP                                             PHONE
Users                                         42    [menu] Users
[search            ] Status [All v]                 [search            ]
Name        Email        Plan   Joined   [...]      Name
------------------------------------------------    Email / plan / joined
row                                                 [...]
```

# Specifications


## Public

### Landing

| | |
|---|---|
| Route | `/` |
| Purpose | Explain HexaCV and show it working |
| Target user | Visitor, signed out |
| Primary goal | Start free, or see enough to trust it |
| Main layout | Centred promise with a framed product view beneath; then sections that alternate between full-width statement and split |
| Header and navigation | Public header, public footer |
| Content hierarchy | Promise; product view; how the parts connect; CV, jobs, applications, interview, skills; how it works; a CV shaped to a job you choose; pricing; questions; close |
| Side panel | None |
| Cards and components | Tabbed product view, split sections, ledger rows, plan table, question rows |
| Primary action | Get Started Free |
| Secondary actions | Explore HexaCV, Sign in, Browse jobs |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Goes to the chosen page |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | No customer counts, scores or quotes; product view labelled as example data; tabs work by keyboard; headline painted without waiting for motion |

### Pricing

| | |
|---|---|
| Route | `/pricing` |
| Purpose | State what is free and what a pass buys |
| Target user | Visitor, signed out |
| Primary goal | Pick a plan knowing the limits |
| Main layout | Four plan columns, then a comparison table and questions |
| Header and navigation | Public header, public footer |
| Content hierarchy | One sentence on paying once; plans; comparison; limits; questions |
| Side panel | None |
| Cards and components | Plan columns, table |
| Primary action | Get Pro (the plan already marked in the code) |
| Secondary actions | Create a free account, Get Starter, Get Pro Plus |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Goes to the chosen page |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `billing.plans` |
| Acceptance tests | Prices come from shared plan data and are unchanged; table is readable at 320px |

### Search landing pages

| | |
|---|---|
| Route | `/ai-resume-builder`, `/ats-resume-checker`, `/resume-for-freshers`, `/software-engineer-resume`, `/resume-tailoring`, `/cover-letter-generator`, `/job-application-tracker`, `/guides/remote-jobs-india` |
| Purpose | Answer one search question properly |
| Target user | Visitor, signed out |
| Primary goal | Get the answer, then use the matching tool |
| Main layout | Heading and answer, a worked example, then the tool |
| Header and navigation | Public header, public footer |
| Content hierarchy | Answer; example; how HexaCV does it; questions; related pages |
| Side panel | None |
| Cards and components | Breadcrumb, before and after example, question rows |
| Primary action | Named per page |
| Secondary actions | Related guides |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Goes to the chosen page |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Each address has its own title and h1; breadcrumb target 44px; example text passes contrast |

### CV example

| | |
|---|---|
| Route | `/resume-examples/:country/:role` |
| Purpose | Show a finished CV for a role |
| Target user | Visitor, signed out |
| Primary goal | Use it as a starting point |
| Main layout | Explanation beside the CV sheet |
| Header and navigation | Public header, public footer |
| Content hierarchy | Role; sheet; what makes it work |
| Side panel | CV sheet |
| Cards and components | CV sheet |
| Primary action | Build one like this |
| Secondary actions | Other examples |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Goes to the chosen page |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Sheet scales with no sideways scroll at 320px |

### Contact

| | |
|---|---|
| Route | `/contact` |
| Purpose | Reach support |
| Target user | Visitor, signed out |
| Primary goal | Send a question that can be answered |
| Main layout | Split: how to reach us, then the form |
| Header and navigation | Public header, public footer |
| Content hierarchy | Contact details; form |
| Side panel | Contact details |
| Cards and components | Form |
| Primary action | Send message |
| Secondary actions | Email address |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Form is replaced by a confirmation |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `support.list`, `support.create` |
| Acceptance tests | A wrong field is named and focused; text survives a failure |

### Terms, privacy, refund and cookies

| | |
|---|---|
| Route | `/terms`, `/privacy`, `/refund`, `/cookies` |
| Purpose | State the rules plainly |
| Target user | Visitor, signed out |
| Primary goal | Find one clause quickly |
| Main layout | 720px of text with a contents list beside it from 1024px |
| Header and navigation | Public header, public footer |
| Content hierarchy | Title and date; contents; clauses |
| Side panel | Contents |
| Cards and components | Prose |
| Primary action | None |
| Secondary actions | Links between the four |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Goes to the chosen page |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Wording unchanged; contents links move focus |

### Not found

| | |
|---|---|
| Route | `/404 and any unknown address` |
| Purpose | Recover from a wrong address |
| Target user | Visitor, signed out |
| Primary goal | Get back on track |
| Main layout | Left-aligned message with three links |
| Header and navigation | Public header, public footer |
| Content hierarchy | What happened; where to go |
| Side panel | None |
| Cards and components | Links |
| Primary action | Go to HexaCV |
| Secondary actions | Find Jobs, My CV |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: fixed content |
| Loading state | None: static |
| Error state | None: static |
| Success state | Goes to the chosen page |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Has h1 and main; no broken link |

## Sign in

### Sign in

| | |
|---|---|
| Route | `/login` |
| Purpose | Return to your account |
| Target user | Visitor |
| Primary goal | Be back where you were |
| Main layout | One 400px column on white; from 1024px, a panel on the wash showing what is kept in the account |
| Header and navigation | Logo only, no menu |
| Content hierarchy | Welcome back; Google; email and password; guest |
| Side panel | What the account keeps |
| Cards and components | Form, divider |
| Primary action | Log in |
| Secondary actions | Continue with Google, Forgot password?, Continue as guest, Sign up |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: a form |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | Message above the form; typed email stays. Expired session: says so, and returns to the same page |
| Success state | Returns to the page asked for |
| Permission state | Already signed in: goes on to the page asked for |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Wrong password, no connection and expired session each have their own words; password can be shown; every target 44px |

### Register

| | |
|---|---|
| Route | `/register` |
| Purpose | Create an account |
| Target user | Visitor |
| Primary goal | Start with as little typing as possible |
| Main layout | Same as sign in |
| Header and navigation | Logo only, no menu |
| Content hierarchy | Google; name, email, password; terms |
| Side panel | What is free |
| Cards and components | Form |
| Primary action | Create account |
| Secondary actions | Continue with Google, Log in, Continue as guest |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: a form |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | Email in use offers Log in |
| Success state | Home, or the draft made as a guest |
| Permission state | Already signed in: goes on to the page asked for |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Password rule is visible before it is broken; guest draft carries over |

## Start

### Target role

| | |
|---|---|
| Route | `/builder/target` |
| Purpose | Say what the CV is for |
| Target user | Guest or signed in |
| Primary goal | Give a role, and a job if there is one |
| Main layout | One question group per split section |
| Header and navigation | Public header, public footer |
| Content hierarchy | Role; job description; country |
| Side panel | Why each is asked |
| Cards and components | Fields, disclosure |
| Primary action | Build my CV (or Sign in to build your resume) |
| Secondary actions | Skip for now, Continue as guest |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible: a form |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Goes to the builder |
| Permission state | Open to guests |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `credits.getBalance`, `resume.startBuild`, `ai.generateFullResume`, `billing.plans` |
| Acceptance tests | Has main; the button names a missing role instead of staying grey |

### Check what was read

| | |
|---|---|
| Route | `/builder/review-draft` |
| Purpose | Catch reading mistakes before building on them |
| Target user | Guest or signed in |
| Primary goal | Confirm or go back |
| Main layout | Split: what was found, then the values |
| Header and navigation | Public header, public footer |
| Content hierarchy | What was read; what was not |
| Side panel | None |
| Cards and components | Ledger rows |
| Primary action | Continue |
| Secondary actions | Start over |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | No draft: goes to the landing page |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Goes to Target role |
| Permission state | Open to guests |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Missing sections are named |

### Upload a CV

| | |
|---|---|
| Route | `/builder/upload` |
| Purpose | Bring in an existing CV |
| Target user | Guest or signed in |
| Primary goal | Editable CV from a file |
| Main layout | Four start tabs, then one drop area |
| Header and navigation | App shell, My CV highlighted; tabs for the four ways to start |
| Content hierarchy | Drop area; accepted types; after that, the editor |
| Side panel | None |
| Cards and components | Tabs, drop area |
| Primary action | Upload and Parse |
| Secondary actions | Browse files, other three tabs |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | The drop area |
| Loading state | Names the stage; no percentage |
| Error state | What failed and what was kept, with Try again |
| Success state | Editor opens with a message |
| Permission state | Open to guests |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Wrong type and size are explained; works by keyboard; no ATS promise |

### Write a CV

| | |
|---|---|
| Route | `/builder/scratch` |
| Purpose | Write a CV from nothing |
| Target user | Guest or signed in |
| Primary goal | Finish one section at a time |
| Main layout | Section list, form; on a phone, 'Section 2 of 12' with the form only |
| Header and navigation | App shell, My CV highlighted; tabs for the four ways to start |
| Content hierarchy | Section name; fields; next |
| Side panel | Section list |
| Cards and components | Fields, section list |
| Primary action | Continue |
| Secondary actions | Back, Skip, Preview |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Example text in each field |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Editor opens |
| Permission state | Open to guests |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Labels not all caps; fields 44px; moving back keeps text |

### Write with AI

| | |
|---|---|
| Route | `/builder/ai` |
| Purpose | Turn a description into a CV |
| Target user | Guest or signed in |
| Primary goal | First draft from real facts |
| Main layout | One large field with what to include beside it |
| Header and navigation | App shell, My CV highlighted; tabs for the four ways to start |
| Content hierarchy | Your description; what helps; cost |
| Side panel | What to include |
| Cards and components | Textarea |
| Primary action | As in the app, with its credit cost |
| Secondary actions | Other three tabs |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Example of a good description |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Editor opens |
| Permission state | Sign-in when a credit is needed |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Says that it only uses what was written |

### From LinkedIn

| | |
|---|---|
| Route | `/builder/linkedin` |
| Purpose | Reuse a LinkedIn profile |
| Target user | Guest or signed in |
| Primary goal | Editable CV from pasted text or its PDF |
| Main layout | Steps, then the field |
| Header and navigation | App shell, My CV highlighted; tabs for the four ways to start |
| Content hierarchy | How to get it; paste; continue |
| Side panel | Steps |
| Cards and components | Ordered steps, textarea |
| Primary action | As in the app |
| Secondary actions | Other three tabs |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | The steps |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Editor opens |
| Permission state | Open to guests |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Never asks for a LinkedIn password |

## App

### Home

| | |
|---|---|
| Route | `/dashboard` |
| Purpose | Say what to do next |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Finish the most useful thing now |
| Main layout | Work and aside |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Next step; waiting on you; where things stand; saved jobs |
| Side panel | Your CV, career tools |
| Cards and components | Next-step row, ledger rows, document row |
| Primary action | The next step, named |
| Secondary actions | Open CV, tool links |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | New account: three starting steps |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | A finished row leaves the list |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `applications.list`, `resume.list`, `jobs.search`, `profile.get`, `jobs.saved`, `automation.overview` |
| Acceptance tests | No tile of numbers; at most one filled button; next step is above the fold at 390px |

### Career profile

| | |
|---|---|
| Route | `/profile` |
| Purpose | Keep the facts used to compare jobs |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Accurate preferences in one sitting |
| Main layout | Ledger: skills, experience, places, pay, companies to skip |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What you do; where; kind of work; limits |
| Side panel | Section names and why each is asked |
| Cards and components | Chips, selects, fields, fixed save bar |
| Primary action | Save profile |
| Secondary actions | Add skills from my latest resume, See jobs |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Fields say what they affect |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Profile saved, changes kept in place |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `profile.save`, `profile.get` |
| Acceptance tests | Save bar never covers a field; chips have a 44px target |

## CV

### My CV

| | |
|---|---|
| Route | `/cv` |
| Purpose | Hold every CV and the tools for them |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Open the right CV, or start one |
| Main layout | Shelf of sheets, then tools as rows in two columns |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | CVs; tools |
| Side panel | None |
| Cards and components | CV sheet, ledger rows, menu |
| Primary action | New CV |
| Secondary actions | Upload a CV, Open, delete |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | One line, New CV and Upload a CV |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | New CV appears first |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Never shows the empty state while loading; delete asks first |

### CV view

| | |
|---|---|
| Route | `/cv/view?id=` |
| Purpose | Read the exact document that downloads |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Download, or decide what to fix |
| Main layout | Desk: checks left, sheet right |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Title and actions; sheet; what to check |
| Side panel | Named checks, what was reworded |
| Cards and components | CV sheet, checks |
| Primary action | Download PDF |
| Secondary actions | Edit, Word, Improve |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | No id: goes to My CV |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | File downloads |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `resume.create`, `cv.write`, `cv.choose`, `cv.writing` |
| Acceptance tests | Preview matches the PDF; sheet scales with no sideways page scroll |

### CV editor

| | |
|---|---|
| Route | `/builder?id=` |
| Purpose | Edit with the result in view |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Correct CV, downloaded |
| Main layout | Desk: open one section left, sheet right; phone has Edit and Preview tabs |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Name and saved state; actions; section; sheet |
| Side panel | CV sheet, fixed while scrolling |
| Cards and components | Accordion, fields, CV sheet |
| Primary action | Download PDF |
| Secondary actions | Improve the wording, Download Word, undo, redo, move, hide |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Each empty section has an Add button |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Saved, without a toast |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Typing updates the sheet; reorder works by keyboard; fields 44px; form is usable at 320px without the preview beside it |

### Versions and comparison

| | |
|---|---|
| Route | `/cv/versions` |
| Purpose | Keep a CV per job and see what changed |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Find or restore a version |
| Main layout | Ledger: choose, compare, improve |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Which CV; comparison; what to improve |
| Side panel | Section names |
| Cards and components | Selects, difference view |
| Primary action | Make a copy |
| Secondary actions | Compare, Restore |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says that versions appear after saving |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Names the copy or the restored version |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `resume.list`, `resume.getHistory`, `resume.restoreVersion`, `resume.duplicate` |
| Acceptance tests | Added and removed text differ by more than colour; two columns stack under 1024px |

### ATS check

| | |
|---|---|
| Route | `/dashboard/ats` |
| Purpose | Show which job keywords a CV contains |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Know what is missing |
| Main layout | Desk: CV and job on the left, result on the right; result below on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What it does; CV; job; result |
| Side panel | Keywords found and missing |
| Cards and components | Select, textarea, result rows |
| Primary action | Check this CV |
| Secondary actions | Choose another CV, copy or open the result |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Result area says what will appear |
| Loading state | Names the stage; the form stays readable |
| Error state | What failed and what was kept, with Try again |
| Success state | Result gets focus |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `ai.calculateScore`, `ai.generateSuggestions` |
| Acceptance tests | No score; found and missing are words, not colours |

### CV review

| | |
|---|---|
| Route | `/dashboard/analyzer` |
| Purpose | Read a CV critically |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Know what to fix first |
| Main layout | Desk: CV and job on the left, result on the right; result below on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What it does; CV; job; result |
| Side panel | Strengths and fixes in order |
| Cards and components | Select, textarea, result rows |
| Primary action | Review this CV |
| Secondary actions | Choose another CV, copy or open the result |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Result area says what will appear |
| Loading state | Names the stage; the form stays readable |
| Error state | What failed and what was kept, with Try again |
| Success state | Result gets focus |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `ai.analyzeResume` |
| Acceptance tests | No score; each point quotes the CV |

### Read a job description

| | |
|---|---|
| Route | `/dashboard/jd-analyzer` |
| Purpose | Pull requirements out of a listing |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Know what is really asked |
| Main layout | Desk: CV and job on the left, result on the right; result below on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What it does; CV; job; result |
| Side panel | Requirements by kind |
| Cards and components | Select, textarea, result rows |
| Primary action | Read this job |
| Secondary actions | Choose another CV, copy or open the result |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Result area says what will appear |
| Loading state | Names the stage; the form stays readable |
| Error state | What failed and what was kept, with Try again |
| Success state | Result gets focus |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `ai.analyzeJobDescription` |
| Acceptance tests | No CV needed; long text is counted |

### Match a CV to a job

| | |
|---|---|
| Route | `/dashboard/matcher` |
| Purpose | Compare a CV with requirements |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | See what lines up |
| Main layout | Desk: CV and job on the left, result on the right; result below on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What it does; CV; job; result |
| Side panel | Requirement by requirement |
| Cards and components | Select, textarea, result rows |
| Primary action | Compare |
| Secondary actions | Choose another CV, copy or open the result |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Result area says what will appear |
| Loading state | Names the stage; the form stays readable |
| Error state | What failed and what was kept, with Try again |
| Success state | Result gets focus |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `ai.matchResumeToJob` |
| Acceptance tests | Each requirement shows its evidence or says there is none |

### Improve a CV for a job

| | |
|---|---|
| Route | `/dashboard/optimizer` |
| Purpose | Suggest better wording from true facts |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Accept the good suggestions |
| Main layout | Desk: CV and job on the left, result on the right; result below on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What it does; CV; job; result |
| Side panel | Suggestions as old and new |
| Cards and components | Select, textarea, result rows |
| Primary action | Suggest improvements |
| Secondary actions | Choose another CV, copy or open the result |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Result area says what will appear |
| Loading state | Names the stage; the form stays readable |
| Error state | What failed and what was kept, with Try again |
| Success state | Result gets focus |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `ai.optimizeResume` |
| Acceptance tests | Blue like every other tool; section chips have 44px targets |

### Cover letter

| | |
|---|---|
| Route | `/dashboard/cover-letter` |
| Purpose | Draft a letter from a CV and a job |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | A letter worth editing |
| Main layout | Desk: CV and job on the left, result on the right; result below on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | What it does; CV; job; result |
| Side panel | The letter on a sheet |
| Cards and components | Select, textarea, result rows |
| Primary action | Write the letter |
| Secondary actions | Choose another CV, copy or open the result |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Result area says what will appear |
| Loading state | Names the stage; the form stays readable |
| Error state | What failed and what was kept, with Try again |
| Success state | Result gets focus |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `ai.generateCoverLetter` |
| Acceptance tests | No gradient; labels are text colour; credit cost shown |

## Jobs

### Find Jobs

| | |
|---|---|
| Route | `/jobs`, `/jobs/:id` |
| Purpose | Find real listings and judge them |
| Target user | Anyone; matching needs an account |
| Primary goal | Save or prepare one job |
| Main layout | List and detail; on a phone each is its own page |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Search; quick filters; count; list; job |
| Side panel | Reading pane |
| Cards and components | Search, filter sheet, chips, rows, fact ledger, fit in words |
| Primary action | Prepare and apply |
| Secondary actions | Save, Company site, Skill gaps, Practise |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Names the filters in the way, with Clear filters |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Saved, shown on the button |
| Permission state | Guests read jobs; saving asks them to sign in and comes back |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `jobs.search`, `jobs.get`, `jobs.save`, `jobs.unsave`, `jobs.explain` |
| Acceptance tests | List keeps its place; only the pane scrolls by itself, from 1024px; filter sheet has a fixed footer on a phone; pay is shown only when stated |

### For you

| | |
|---|---|
| Route | `/recommended` |
| Purpose | Order listings by fit with the profile |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Spend time on suitable jobs |
| Main layout | Rows with the reason on each |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Best fits; what was left out and why |
| Side panel | None |
| Cards and components | Job rows |
| Primary action | Open a job |
| Secondary actions | Save, change preferences |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says which preference is too narrow |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Saved |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `automation.jobs` |
| Acceptance tests | Reasons are words, no percentage |

### Saved

| | |
|---|---|
| Route | `/saved` |
| Purpose | Hold jobs to come back to |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Move one forward or drop it |
| Main layout | Rows |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Jobs; closed ones marked |
| Side panel | None |
| Cards and components | Job rows |
| Primary action | Prepare and apply |
| Secondary actions | Remove |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | One line and Find Jobs |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row leaves the list |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `jobs.saved`, `jobs.unsave` |
| Acceptance tests | A closed job says so |

### Add a hiring post

| | |
|---|---|
| Route | `/jobs/add` |
| Purpose | Bring in a post found elsewhere |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | A job that can be prepared |
| Main layout | Ledger: paste, then check the details |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Paste; what was read; your posts |
| Side panel | Section names |
| Cards and components | Textarea, fields, rows |
| Primary action | Save this post |
| Secondary actions | Read the text, remove |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | The paste field |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Appears under Your posts |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `hiring.list`, `hiring.analyze`, `hiring.save`, `hiring.remove` |
| Acceptance tests | Says that only this person sees it |

### Hiring snapshot

| | |
|---|---|
| Route | `/market` |
| Purpose | Count what current listings ask for |
| Target user | Anyone |
| Primary goal | Choose what to learn or target |
| Main layout | Statement, then split sections of bars |
| Header and navigation | Public header, public footer |
| Content hierarchy | Date and source; roles; skills; places |
| Side panel | Section names |
| Cards and components | Bar rows with counts |
| Primary action | See these jobs |
| Secondary actions | Choose a field |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says there are no listings to count |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Goes to filtered jobs |
| Permission state | Open to everyone |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `jobs.snapshot` |
| Acceptance tests | Every bar has its number; states that it is not the whole market |

## Applications

### Applications

| | |
|---|---|
| Route | `/applications` |
| Purpose | See every application and what it needs |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Do the next thing on one |
| Main layout | Stage tabs, then a table; labelled rows on a phone |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Stages with counts; coming interviews; table |
| Side panel | None |
| Cards and components | Tabs, table, stage select |
| Primary action | Add a job from elsewhere |
| Secondary actions | Search, open, change stage |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | How an application starts, and Find Jobs |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row and counts change together |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `applications.save`, `applications.list` |
| Acceptance tests | Counts match rows; stage can change by keyboard; no drag and drop |

### Prepare an application

| | |
|---|---|
| Route | `/apply/new` |
| Purpose | Start an application record |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Enough detail to tailor a CV |
| Main layout | Ledger: the job, its description, your CV |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Job; description; CV |
| Side panel | Section names |
| Cards and components | Fields |
| Primary action | As in the app |
| Secondary actions | Cancel |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Filled in when it came from a listing |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Opens the application |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `hiring.list`, `jobs.get`, `resume.list`, `applications.create` |
| Acceptance tests | Missing field is named |

### One application

| | |
|---|---|
| Route | `/applications/:id` |
| Purpose | Do all the work for one job |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Send it, then follow up |
| Main layout | Work and aside |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Job and stage; next step; CV; email or answers; history |
| Side panel | Facts, contact, interview date, reminder |
| Cards and components | CV sheet, suggestions, timeline, fields |
| Primary action | The next step for this stage |
| Secondary actions | Download PDF, edit, change stage, delete |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Each part says how to fill it |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Stage and history update |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `applications.get`, `automation.forApplication`, `applications.save`, `applications.draft`, `applications.writeEmail`, `automation.send`, `automation.schedule`, `automation.cancel`, `automation.resolve`, `gmail.connect`, `gmail.finish`, `applications.remove`, `applications.saveAsResume` |
| Acceptance tests | Nothing is sent without a confirmation naming the address; one filled button at a time; aside comes after the next step on a phone |

## Career tools

### Interview practice

| | |
|---|---|
| Route | `/interview` |
| Purpose | Rehearse real questions |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Improve one answer |
| Main layout | Work and aside; the question alone in large type |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Position; question; answer; feedback |
| Side panel | Past sets |
| Cards and components | Question, textarea, feedback rows |
| Primary action | Get feedback |
| Secondary actions | Next question, Previous, New set of 5 (1 credit), delete a set |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Choose a topic |
| Loading state | Says that the answer is being read |
| Error state | What failed and what was kept, with Try again |
| Success state | Feedback appears under the answer |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `interview.answer`, `interview.list`, `interview.start`, `interview.remove` |
| Acceptance tests | Named points, no score; says it cannot predict an interview; answer survives a failure |

### Skill gaps

| | |
|---|---|
| Route | `/gaps` |
| Purpose | Compare a role or job with the profile |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Pick the next skill and plan it |
| Main layout | Work and aside |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Role; missing; already there; plan |
| Side panel | Already on your profile |
| Cards and components | Search, ledger rows, checklist |
| Primary action | Compare |
| Secondary actions | Make a plan (its credit cost), delete plan |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | The search, with a saved job as a shortcut |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Plan steps can be ticked |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `jobs.saved`, `career.gaps`, `career.roadmaps`, `career.createRoadmap`, `career.setActivityDone`, `career.deleteRoadmap` |
| Acceptance tests | Comparison is free and says so; progress counts real ticks |

### Assistant

| | |
|---|---|
| Route | `/assistant` |
| Purpose | Answer questions using the person's own records |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | A usable answer |
| Main layout | One 720px column, question box at the bottom |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Conversation; box; cost |
| Side panel | None; earlier chats in a select |
| Cards and components | Messages, example questions, textarea |
| Primary action | Send |
| Secondary actions | New chat, example questions, delete chat |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Three example questions |
| Loading state | Says what it is reading |
| Error state | What failed and what was kept, with Try again |
| Success state | Answer is announced |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `assistant.list`, `assistant.get`, `assistant.send`, `assistant.remove` |
| Acceptance tests | Box stays above the phone tabs; long answers wrap; says answers can be wrong |

## Auto Apply

### Auto Apply

| | |
|---|---|
| Route | `/auto-apply` |
| Purpose | Send tailored applications within limits the person set |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Safe set-up, then a clear queue |
| Main layout | Ledger. Set-up: five steps. Running: state, queue, history |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | On or off and why; what needs approval; sent; limits |
| Side panel | Section names |
| Cards and components | Steps, switch, queue rows, dialogs |
| Primary action | The current step, or Review and turn on |
| Secondary actions | Pause, change limits, Disconnect, preview the PDF |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Queue says when the next search is |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | State changes in words |
| Permission state | Gmail not connected: says what is asked for and why, before Google's page |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `automation.overview`, `resume.list`, `gmail.connect`, `gmail.disconnect`, `gmail.finish`, `automation.save`, `automation.pause`, `automation.resume`, `automation.stop`, `profile.get`, `resume.create`, `profile.save`, `automation.confirmProfile`, `automation.activate` |
| Acceptance tests | Off is unmistakable; every send names its address; steps are a real sequence so they are numbered |

## Account

### Settings

| | |
|---|---|
| Route | `/dashboard/settings` |
| Purpose | Control the account and its data |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Change one thing |
| Main layout | Ledger |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Shortcuts; name; sign-in; privacy and data; delete |
| Side panel | Section names |
| Cards and components | Rows, switch, typed confirmation |
| Primary action | Save name |
| Secondary actions | Email me a reset link, Sign out, Download, Delete account |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Not possible |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Says what changed |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `auth.updateProfile`, `auth.setEvaluationOptOut`, `account.export`, `account.delete` |
| Acceptance tests | Download sits just above delete; delete says what goes and what the law keeps |

### Plan and billing

| | |
|---|---|
| Route | `/dashboard/billing` |
| Purpose | Show the balance and sell a pass honestly |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Know what is left, buy if needed |
| Main layout | Ledger: balance, buy, history |
| Header and navigation | App shell: sidebar from 768px, top bar and five tabs on a phone |
| Content hierarchy | Balance; passes; payments |
| Side panel | Section names |
| Cards and components | Balance, radio rows, table |
| Primary action | Get the chosen pass, with its price |
| Secondary actions | Terms, Refund Policy, invoice |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | No payments yet |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | /billing/success |
| Permission state | Test mode is labelled |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `billing.status`, `billing.plans`, `billing.history` |
| Acceptance tests | Price on the button equals the chosen plan; agreement is required and named if missing |

### Payment result

| | |
|---|---|
| Route | `/billing/success`, `/billing/failed` |
| Purpose | Say what happened to the money |
| Target user | Early-career tech job seeker in India, signed in |
| Primary goal | Carry on, or try again |
| Main layout | One 480px column |
| Header and navigation | Logo only, no menu |
| Content hierarchy | Outcome; facts; next step |
| Side panel | None |
| Cards and components | Fact ledger |
| Primary action | Success: go on. Failure: Try again |
| Secondary actions | Plan and billing, Contact |
| Labels and icons | Buttons read as written above; no icon-only controls except the menu and theme buttons, both named |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | No payment found: says so |
| Loading state | Checking with the server |
| Error state | What failed and what was kept, with Try again |
| Success state | Shows only what the server confirmed |
| Permission state | Signed out: sign-in panel that says what the account keeps |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `billing.status` |
| Acceptance tests | Never says paid from the address alone; failure says whether money moved |

## Admin

### Admin: Overview

| | |
|---|---|
| Route | `/admin?tab=overview` |
| Purpose | Show how the product is used |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Period; figures; where people stop |
| Side panel | Section list |
| Cards and components | Figures, bar rows |
| Primary action | None |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.overview` |
| Acceptance tests | Figures in one ruled grid; period is in the address or announced |

### Admin: Users

| | |
|---|---|
| Route | `/admin?tab=users` |
| Purpose | Find and help an account |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Search; table |
| Side panel | Section list |
| Cards and components | Table, dialog |
| Primary action | Row actions |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.userActivity`, `admin.users`, `admin.setSuspended`, `admin.setUserRole`, `admin.grantPass` |
| Acceptance tests | Suspending asks first and names the account |

### Admin: Jobs and sources

| | |
|---|---|
| Route | `/admin?tab=jobs` |
| Purpose | Keep listings flowing |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | State; schedule; add; sources |
| Side panel | Section list |
| Cards and components | Table, fields |
| Primary action | Refresh now |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `jobSources.list`, `jobSources.setEnabled`, `jobSources.remove`, `jobSources.saveSettings`, `jobSources.refresh`, `jobSources.add`, `admin.listings`, `admin.setListingRemoved` |
| Acceptance tests | State is a word and icon; a failing source sorts first or is filterable |

### Admin: Applications and email

| | |
|---|---|
| Route | `/admin?tab=autoApply` |
| Purpose | Watch automatic sending |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Failures; sends; settings |
| Side panel | Section list |
| Cards and components | Tables, switches |
| Primary action | Save settings |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `automation.admin.sends`, `automation.admin.get`, `automation.admin.save` |
| Acceptance tests | Every switch has a name |

### Admin: Payments

| | |
|---|---|
| Route | `/admin?tab=payments` |
| Purpose | Check and refund payments |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Totals; table |
| Side panel | Section list |
| Cards and components | Table, dialog |
| Primary action | Row actions |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.payments`, `admin.refundPayment` |
| Acceptance tests | Refund asks first and names the amount |

### Admin: AI cost

| | |
|---|---|
| Route | `/admin?tab=ai` |
| Purpose | Watch what AI calls cost |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Period; totals; by feature |
| Side panel | Section list |
| Cards and components | Table |
| Primary action | None |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.setModelRoute`, `admin.featureUsage`, `admin.usage`, `admin.setAiPaused` |
| Acceptance tests | Estimates are labelled as estimates |

### Admin: SEO

| | |
|---|---|
| Route | `/admin?tab=seo` |
| Purpose | Check public pages |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Pages; problems |
| Side panel | Section list |
| Cards and components | Table |
| Primary action | None |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | None from the server |
| Acceptance tests | Addresses wrap |

### Admin: Support

| | |
|---|---|
| Route | `/admin?tab=support` |
| Purpose | Answer messages |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Open; answered |
| Side panel | Section list |
| Cards and components | Rows |
| Primary action | Row actions |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.tickets`, `admin.setTicketStatus` |
| Acceptance tests | A person's text is shown as text |

### Admin: System health

| | |
|---|---|
| Route | `/admin?tab=health` |
| Purpose | See what is working |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Problems first; services |
| Side panel | Section list |
| Cards and components | Rows with state |
| Primary action | None |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.health`, `admin.keys`, `admin.testKey` |
| Acceptance tests | Names what a failure affects; no secret shown |

### Admin: Audit log

| | |
|---|---|
| Route | `/admin?tab=audit` |
| Purpose | Trace who did what |
| Target user | Administrator |
| Primary goal | See the state, act on one row |
| Main layout | Full-width table or figures under one heading |
| Header and navigation | App shell with the admin section list; menu button on a phone |
| Content hierarchy | Newest first |
| Side panel | Section list |
| Cards and components | Table |
| Primary action | None |
| Secondary actions | Filters, row actions |
| Labels and icons | Buttons read as written above; icon-only controls (menu, back, delete, move, close) carry an `aria-label` |
| Responsive layout | Two columns become one below 1024px, in reading order. Phone fields and main buttons are full width |
| Empty state | Says nothing matches, with Clear filters where there are any |
| Loading state | Real heading, then a skeleton in the shape of the content |
| Error state | What failed and what was kept, with Try again |
| Success state | Row updates and a toast says what changed |
| Permission state | Not an administrator: refused by the server and told so |
| Accessibility | One h1, sections as h2, labelled fields, results announced |
| Data dependencies | `admin.audit` |
| Acceptance tests | What, to what, when, who |
