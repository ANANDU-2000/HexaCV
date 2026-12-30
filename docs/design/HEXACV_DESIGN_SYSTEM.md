# HexaCV design system

> Replaced on 30 December 2026 by [HEXACV_JOBRIGHT_INSPIRED_DESIGN_SYSTEM.md](HEXACV_JOBRIGHT_INSPIRED_DESIGN_SYSTEM.md). Kept for its history.

Your AI-Powered Career Operating System.

This file says what the interface is made of. [REFERO_RESEARCH_LEDGER.md](REFERO_RESEARCH_LEDGER.md) says
where the direction came from, [PAGE_WIREFRAMES.md](PAGE_WIREFRAMES.md) how each page uses it, and
[INTERACTION_AND_MOTION_SPEC.md](INTERACTION_AND_MOTION_SPEC.md) how it behaves. Tokens live in
[client/src/index.css](../../client/src/index.css); components in `client/src/shared/ui`.

## The idea

**Say one plain thing, then show the real thing.** HexaCV's value is that it does not make things up, so
the design does not dress things up. Big quiet type, white space, hairlines, one blue. The most
decorative object on any page is the person's own CV.

Personality: confident, professional, modern, trustworthy, human-centred, technologically advanced, calm.

What makes a HexaCV page recognisable:

1. **The split section.** On a wide screen a section's name and explanation sit in a left column and its
   controls or data on the right, with a hairline between sections. It replaces the narrow stack of boxes that
   left half of each desktop page empty.
2. **The ledger row.** Facts, tasks and history are rows with a rule between them: label left, value or one
   action right. Not a card each.
3. **Medium-weight display type**, large and tight. No heavy headlines.
4. **The CV as a real sheet of paper**: white, on the pale wash, with the only shadow on the page.

## Colour

| Role | Token | Light | Dark (public pages) | Use |
|---|---|---|---|---|
| Background | `background` | `#FFFFFF` | `#000000` | Page |
| Surface | `card` | `#FFFFFF` | `#1D1D1F` | Panels, dialogs |
| Wash | `muted` | `#F4F6F8` | `#2C2C2E` | Sidebar, desk behind a CV, table head, hover |
| Border | `border` | `#E1E5EA` | `#38383A` | Hairlines |
| Input edge | `input` | `#8A929E` | `#7C7C80` | Field outlines; 3:1 against white |
| Text | `foreground` | `#1D1D1F` | `#F5F5F7` | Reading |
| Muted text | `muted-foreground` | `#5A616B` | `#A1A1A6` | Help and secondary facts |
| Primary | `primary` | `#0066CC` | `#2997FF` | The main action, links, the selected item |
| Primary, pressed | `primary-dark` | `#004F9F` | `#64B0FF` | Hover and pressed |
| Accent | `accent-soft` | `#E8F2FC` | `#0B2A47` | Secondary button, selected row |
| Accent text | `accent-ink` | `#00539F` | `#9CCBFF` | Text on accent |
| Secondary | `secondary` | `#1D1D1F` | `#F5F5F7` | Solid dark fill, used for the closing band |
| Success | `success`, `success-soft` | `#067647`, `#E7F6EE` | `#5CCB95`, `#0F2E20` | Done, sent, connected |
| Warning | `warning`, `warning-soft` | `#B54708`, `#FEF3E6` | `#F0A04B`, `#3A2410` | Needs the person's attention |
| Error | `destructive`, `destructive-soft` | `#C4001A`, `#FDECEE` | `#F97066`, `#3D1418` | Failed, or will delete |
| Information | `info`, `info-soft` | `#00539F`, `#E8F2FC` | `#9CCBFF`, `#0B2A47` | Neutral notice |
| Disabled | `disabled`, `disabled-ink` | `#E9ECF0`, `#6B727D` | `#2C2C2E`, `#8E8E93` | Cannot be used now; says why nearby |

Rules:

- Blue means pressable or selected. Icons, labels and headings are not blue.
- One filled blue button per view. Everything else is outline, soft or text.
- A status always has a word. Colour alone never carries meaning.
- No gradients, no second brand colour. A CV template's own colours belong to the CV.

## Type

One family, **Inter**, which the app already loads, with its optical-size axis so large text uses the
display cut. It comes first in the stack, so Windows, Mac and Android show the same page.

| Role | Class | Phone | Desktop | Weight | Line | Tracking |
|---|---|---|---|---|---|---|
| Display | `type-display` | 42px | 84px | 500 | 1.0 | -0.045em |
| Marketing section | `type-section` | 32px | 56px | 500 | 1.05 | -0.04em |
| Page title | `type-page` | 28px | 34px | 600 | 1.15 | -0.025em |
| Section title | `type-title` | 18px | 18px | 600 | 1.35 | -0.01em |
| Lead | `type-lead` | 18px | 20px | 400 | 1.5 | -0.01em |
| Body | `text-base` | 16px | 16px | 400 | 1.5 | 0 |
| Interface | `text-sm` | 14px | 14px | 400 or 500 | 1.45 | 0 |
| Label and caption | `text-xs` | 12px | 12px | 500 | 1.35 | 0 |
| Button | in component | 15px | 14px | 550 | 1 | 0 |
| Number | `tabular-nums` | as role | as role | as role | as role | 0 |

12px is the smallest text. Fields use 16px on phones so iOS does not zoom. Sentence case everywhere, no
all-caps labels. Lines of prose stay under 72 characters.

## Space, radius, elevation

Spacing uses a 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Inside a group 8 to 12, between groups 24, between
sections 32 in the app and 64 (phone) or 128 (desktop) on public pages.

| Token | Value | Use |
|---|---|---|
| `radius-md` | 8px | Buttons, fields, menus |
| `radius-xl` | 12px | Panels, dialogs |
| `radius-2xl` | 16px | The framed product view |
| `radius-full` | full | Chips, avatars, switches |
| `shadow-paper` | `0 1px 2px rgb(16 24 40/.06), 0 8px 24px -8px rgb(16 24 40/.12)` | A CV sheet |
| `shadow-float` | `0 12px 32px -12px rgb(16 24 40/.18)` | Menus, dialogs, toasts |
| `shadow-stage` | `0 13px 50px rgb(12 40 80/.12), 0 60px 90px -20px rgb(16 24 40/.12)` | The landing product view |

Everything else is flat.

## Layout

| | Value |
|---|---|
| Public maximum width | 1200px |
| Public gutters | 16px phone, 24px tablet, 32px desktop |
| Public header | 64px |
| App sidebar | 240px, can be collapsed to icons |
| App phone bar and tabs | 56px and 64px |
| App content maximum | 1120px |
| App gutters | 16px phone, 32px from 1024px |
| Dialog | 440px confirmation, 640px form |
| Side sheet | 420px desktop, full width from the bottom on a phone |
| Breakpoints | 640, 768 (sidebar appears), 1024 (split and list/detail), 1280 |

Four frames for app pages. A page picks one because of its task.

| Frame | Shape | Pages |
|---|---|---|
| **Ledger** | Split sections: 240px label, then content | Settings, billing, profile, versions, new application, Auto Apply |
| **Work and aside** | Content, then 320px of facts | Home, one application, skill gaps, interview |
| **List and detail** | 400px list, then the reading pane | Find Jobs, Saved |
| **Desk** | Editor, then the CV on the wash | Builder, CV view, writing tools |

The page itself scrolls. The one exception is the job reading pane at 1024px and wider.

## Components

| Component | Shape | States and rules |
|---|---|---|
| **Button** | 44px high, 8px corners. Primary filled blue, secondary soft blue, outline, ghost, destructive | Hover darkens; press moves 1px; busy keeps its width and says what is happening; disabled has its reason beside it |
| **Icon button** | 44 by 44px | `aria-label` always; tooltip on desktop |
| **Input, textarea** | 44px or taller, 1px edge, 8px corners, white | Label above, help below, error below in words with an icon; blue ring on focus |
| **Select** | Same box as an input | Native on phones where the app already uses it |
| **Search** | Input with a leading icon | Clears with a button; result count is announced |
| **Filter chip** | 36px pill inside a 44px target | Selected fills soft blue with a tick; `aria-pressed` |
| **Checkbox, switch** | 20px box, 44 by 24px switch, each with a 44px target | The label is part of the target |
| **Card (panel)** | Hairline, 12px corners, 20px padding | Only when a group must be lifted out: a document, a choice, a warning |
| **Ledger row** | Hairline below, 16px vertical padding | Label, value or note, one action |
| **Table** | Wash header, hairline rows, numbers right | Becomes labelled rows on a phone |
| **Badge** | 24px, soft status colour, icon and word | Never clickable |
| **Tabs** | Text with a 2px underline | Counts beside the name; arrow keys |
| **Dropdown menu** | 8px corners, `shadow-float` | 44px rows on touch |
| **Dialog** | 440 or 640px, title, body, actions right | Focus moves in and returns; Escape closes; bottom sheet under 640px |
| **Drawer** | 420px from the right, from the bottom on phones | Fixed footer with the action |
| **Toast** | Bottom right, above the tabs on phones | One line saying what happened; errors stay until dismissed |
| **Tooltip** | Dark, 12px text | Only repeats an accessible name; never the only place for information |
| **Progress** | 6px bar or "2 of 5" | Only when the total is real; otherwise name the stage |
| **Skeleton** | Wash blocks in the final layout | Heading is real text from the start |
| **Empty state** | One line on what goes here, one button | No illustration |
| **Error state** | What failed, what was kept, Try again | No raw error text |

## Icons

Lucide only. 16px inside text and buttons, 20px in navigation, 1.75 stroke. An icon stands beside a word
unless it is one of: close, menu, back, delete, move up or down, show or hide.

## Images

In order: the running interface, a real CV rendered by the app's own templates, then CSS. No stock photos: nothing in
the product needs one, and a photo of a stranger would imply a customer who does not exist. Example people are
labelled "Example data". Screenshots for documents live in `docs/design/qa`.

## Words

Plain verbs, sentence case. The button says what happens and the confirmation repeats it: "Save changes",
then "Changes saved". Never claim a score, a success rate, a number of users or a result an employer decides.

## Accessibility floor

WCAG 2.2 AA: 4.5:1 text, 3:1 control edges, 44px targets, visible focus, one `h1`, no skipped levels, a `main`
on every page including while loading, every field labelled, status changes announced, reduced motion respected.
