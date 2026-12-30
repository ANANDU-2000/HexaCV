# HexaCV UI/UX research (29 December 2026)

> Newer research, covering every page including admin: [REFERO_RESEARCH_LEDGER.md](design/REFERO_RESEARCH_LEDGER.md) (30 December 2026).

What the best comparable products do on each HexaCV screen, what HexaCV does today, and what to change. Companion to [UI_UX_DECISIONS.md](UI_UX_DECISIONS.md), which records what was already applied.

## Verdict

Keep the current structure. The task-first layout, job list with a detail pane, five bottom tabs and one-section-per-screen builder already match the strongest references. The gaps are inside individual tools: interview practice, the Auto Apply queue, career gaps and the application tracker.

## Priorities

| # | Screen | Change | Effect | Effort |
|---|--------|--------|--------|--------|
| 1 | Interview practice | One question per screen, with progress and a short answer framework | High | Medium |
| 2 | Auto Apply | When on, put the needs-approval queue above the settings | High | Small |
| 3 | Career gaps | Summary line, missing skills first, later plan phases closed | High | Small |
| 4 | Applications | Next action on each card, useful filtered-empty state, search | High | Medium |
| 5 | Jobs | "Clear all filters" in the empty state, applied-filter chips | Medium | Small |
| 6 | Job detail (phone) | Keep "Prepare and apply" reachable while scrolling | Medium | Small |
| 7 | Resume editor | Per-section completeness, accept or dismiss suggestions | Medium | Large |
| 8 | Assistant | Copy and retry on replies, stop while generating | Medium | Medium |

Effect and effort are judgements from reading the code, not measurements.

## Screen by screen

References open at `https://refero.design/pages/<id>` (web) or `https://refero.design/screens/<id>` (phone).

### Home
- **Today:** greeting, setup card, "Waiting on you", four status counts, closest jobs, shortcuts.
- **Best practice:** Teal dashboard with priorities and a pipeline view (web `541a0db4-e0e2-4d29-842c-664fc3942c3d`); short setup checklists (web `007fef39-1323-4171-9cb2-3fcf842cb131`, `d197ffa5-9a1f-4491-8d26-336ec3516471`).
- **Decision:** keep. A weekly application goal is optional and would be a new feature.

### Find jobs
- **Today:** list and sticky detail pane on wide screens, bottom-sheet filters on phones with "Show N jobs", filter chips and sort.
- **Best practice:** Handshake list and detail (web `e2e6fbe4-bdb7-40ba-9469-8b287520d9da`); LinkedIn no-results with "Clear all filters" (phone `6525d73b-4e2b-4dc9-abba-a459d67e327e`); dismiss a job with Undo (phone `3873ea2b-55d2-4016-bb7b-5d4bbff7fbff`).
- **Change:** add "Clear all filters" to "No jobs match these filters"; show applied filters as removable chips; later, dismiss with Undo. Job alerts appear on LinkedIn but need server work, so they are a product decision.

### Job detail
- **Today:** actions above the facts, "At a glance", "How it fits" with have and missing skills.
- **Change:** on phones, repeat the main action in a bar above the tabs once the top one scrolls away.

### Applications
- **Today:** five count filters, stats line, coming interviews, cards with status and "Follow-up due".
- **Best practice:** Teal stage counts and a table with a follow-up date (web `a8365773-c7a5-4445-84f9-f7bcb9fc5bdc`); Parallel status tabs and an empty state that leads to jobs (web `90eaf35a-71f4-4d15-a2b7-fac28fa486bf`).
- **Change:** each card states its next action and allows a status change; replace "Nothing here yet." with a next step for that filter; add search once the list is long.
- **Not recommended:** a drag-and-drop board. Competitors such as Huntr offer one, but it is weak on phones and the earlier audit already decided against it.

### Resume editor
- **Today:** section tabs, Edit and Preview on phones, side by side on desktop.
- **Best practice:** Teal editor with live preview and issue counts per section (web `f8c8300c-14a3-4e37-afca-7c772535031c`); Resume.io completeness bar (web `501399e4-399c-422b-9b9c-35fe2c3f790e`); Grammarly accept, dismiss, Undo (web `b5ae41e2-f98e-4d8f-bb94-3206f0ab16bc`).
- **Change:** mark each section complete or missing from checks the app really runs. Do not show an invented score.

### Starting a CV and signing up
- **Today:** a four-row start list; sign-in offers Google, email and a guest path.
- **Best practice:** Teal import with file, LinkedIn or paste (web `f4b16cf1-5083-4194-9906-03b7ee90dfea`); upload confirmation with a filled preview (web `f02e55f0-0491-4719-b3be-ec8240f41fbb`).
- **Decision:** keep. Do not add a long onboarding tour (Teal's flow runs to 34 screens).

### Interview practice
- **Today:** all five questions and answer boxes stacked in one card; progress as text lines.
- **Best practice:** LinkedIn answer framework before practising (phone `0a5af387-b951-444d-b29a-8e64e2e17458`) and one question per screen (phone `eb9cbad8-5ed2-4b80-b68d-c088a92d9f0f`).
- **Change:** one question at a time with "2 of 5", a framework hint that can be opened before answering, feedback under the answer, progress as bars.

### Career gaps
- **Today:** one flat skill list mixing missing and held; all roadmap phases open.
- **Best practice:** BoldVoice goal count and plan timeline (phone `a42eb4ce-58c2-4676-86fe-39f437b74a4d`, `72f59368-a611-410b-838e-a20ca943a46f`).
- **Change:** lead with "You have x of y skills"; list missing skills first by importance; open only the current phase. Replace the browser confirm box on delete with the app's own dialog.

### Auto Apply
- **Today:** status, Gmail, a long rules form, then the email queue.
- **Best practice:** Cycle batch review of AI output (web `133319aa-354b-4239-ba89-c17aa313054b`).
- **Change:** when Auto Apply is on, order the page status, needs approval, rules (closed), history.

### Assistant
- **Today:** past-chat picker, three starters, job cards, "Thinking…", sticky composer.
- **Best practice:** Gemini reply actions and stop control (phone `402214b6-546c-4161-b21a-23a109f36a82`).
- **Change:** copy and retry under replies; stop while generating. Streaming needs server work.

### Pricing
- **Today:** Free and three one-time passes in four cards, Pro highlighted.
- **Best practice:** stacked plan rows on phones (phone `0df89af3-c788-4390-8846-03eb37d3e163`).
- **Decision:** optional. Do not copy trial countdowns or discount badges; HexaCV sells one-time passes.

### Settings and account
- **Today:** one page with sign out, data export and delete account.
- **Best practice:** grouped rows with the destructive action last (phone `2a31ac69-c3f2-4648-90b6-eedf5fd4016d`, `7ef3c029-1404-4178-9fb2-c7c365b7a0d5`).
- **Decision:** no change proposed.

### Landing page
Redesigned recently (PR #12). Its hero with a single "Build my resume free" action matches Resume.io (web `48344993-ddea-419e-81b3-05f7c30c86e3`). Do not copy their usage counts or outcome claims without real data.

## Competitors

From third-party comparison posts, not checked against the products:

- [elev-ai tracker comparison](https://www.elev-ai.com/blog/best-job-application-tracker-2026)
- [offboard tracker list](https://offboard.co/resources/best-job-application-trackers-2026)
- [resumeflex Teal alternatives](https://resumeflex.com/teal-alternatives/)

They describe Huntr as a drag-and-drop board with contacts and notes, Teal as a list or board tracker with per-job resume versions and follow-up reminders, and Simplify as form autofill that logs applications.

## Limits

- Based on reading HexaCV's code; the app was not run for this research.
- No user testing and no analytics.
- No Nielsen Norman or Baymard study specific to job search apps was found.
- Refero screenshots show a product at one point in time.
- Admin screens were not reviewed.
