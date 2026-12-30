# UI and UX decisions

> **Current design:** [HEXACV_DESIGN_SYSTEM.md](design/HEXACV_DESIGN_SYSTEM.md) (30 December 2026) replaces the visual rules below. The task-first menu and five phone tabs still stand. Results: [DESIGN_QA_REPORT.md](design/DESIGN_QA_REPORT.md).

28 December 2026, branch `feat/ui-ux-polish`, from `main` at `e6007db`.

## What the audit found

Every main screen was captured at 390 and 1440 px before any change.

- Home was one card on an empty screen.
- Page widths differed, so headings moved sideways between pages on desktop.
- Interview practice, skill gaps, assistant and career profile were not in the menu.
- On phones the page title appeared twice.
- The career profile form was very long, with Save only at the end.
- The upload screen had its own blue style and repeated itself.

## Options compared

| Option | What it gives | Why not, or why |
|---|---|---|
| Polish spacing only | Low risk | Leaves the hidden tools and empty Home |
| Kanban dashboard, as in Huntr | Good with many applications | Empty for a new user and needs new features |
| **Task-first layout (chosen)** | Every tool within reach, same colours and fonts | Changes the menu and Home, no new backend |

## What was applied

- One content column for all signed-in pages.
- Desktop menu: a "Career tools" group. Phones keep five bottom tabs; the tools are on Home.
- Home: two columns on desktop, with your CV and career tools beside the next step.
- My CV: tools as a grid instead of a long list.
- Career profile: states folded away, Save stays in reach.
- Upload: one heading, app colours, repeated intro and tip removed.
- Phone top bar shows the brand; small controls made taller.

## References

General guidance, not tested findings: [Material 3](https://m3.material.io/foundations/designing/structure) (touch targets, adaptive navigation), a [Material and Apple comparison](https://www.wavespace.agency/blog/material-design-3-vs-apple-hig), and [job tracker roundups](https://prentus.com/blog/we-found-the-5-best-job-tracker-tools-on-the-market) for how competitors frame the tracker. Refero was not available in the first pass; see the review below.

## Checked

- TypeScript, 619 unit tests and the app build pass.
- Main screens at 320, 390, 768, 1024, 1440 and 1920 px: no sideways scroll.
- An older browser journey has 5 failing steps (recommended jobs, skill-gap plan, Word export, application stats). They fail the same way without these changes, so these parts are **not verified** here.

## Not done

- Admin screens were not redesigned or checked.
- Safari, Firefox, real phones and screen readers were not tried.

## Refero review (added after the first pass)

Refero was connected later and used to check the decisions against real products.

- [Teal home](https://refero.design/pages/541a0db4-e0e2-4d29-842c-664fc3942c3d): main column with priorities, narrow side column. Matches the new Home.
- [Teal resume import](https://refero.design/pages/f4b16cf1-5083-4194-9906-03b7ee90dfea): tabs for file, LinkedIn and paste. **Applied:** tabs on the builder screens.
- [LinkedIn jobs on phones](https://refero.design/screens/25721fc8-8fa1-456e-b123-85c5b81b677a): save from the list. **Applied:** save button on each job.
- Teal's pipeline chart and weekly goal were not copied: they need data HexaCV does not collect.

## Third pass: the builder and the assistant on phones

| Screen | Options compared | Chosen |
|---|---|---|
| Builder start | Large banner with choices repeated in a bottom bar; a short list | Short list of the four ways to start |
| Writing from scratch | Twelve small step buttons; one section per screen | One section per screen, "Step N of 12", a jump menu, Back and Continue fixed at the bottom |
| Assistant | Message box at the end of the page; fixed above the tabs | Fixed above the tabs |

References: [Instagram setup list](https://refero.design/screens/309e95d1-ec7a-440d-82b4-37de8328d41b), [How We Feel step form](https://refero.design/screens/2b16ad4d-c693-4959-b9c0-e6b7f702e4fe), [Gemini message box](https://refero.design/screens/04aea970-6ad3-48ab-83b9-1ce2fd7ea6f7).

Also: the guided builder now uses the app colours, the live editor has a page heading, "Log out" is hidden on builder screens on phones, and the review step no longer claims that every section is filled.

Checked: the guided builder from first step to live editor at 390 px; builder, scratch, targeting and assistant at 320, 768 and 1440 px with no sideways scroll; TypeScript, 619 unit tests and the build.
