# HexaCV design system

The current design system. It replaces the blue system in [HEXACV_DESIGN_SYSTEM.md](HEXACV_DESIGN_SYSTEM.md).
Tokens live in [client/src/index.css](../../client/src/index.css), components in `client/src/shared/ui`.
Logo rules are in [HEXACV_BRAND_IDENTITY.md](HEXACV_BRAND_IDENTITY.md), motion in
[HEXACV_MOTION_SYSTEM.md](HEXACV_MOTION_SYSTEM.md).

## Principles

1. **Evidence beside the claim.** A fit label always has its reasons. A suggestion always has your own line next to it.
2. **Green means you can act, or this is about you.** Nothing else is green.
3. **One main action per screen.**
4. **Unknown is an answer.** Show "Not stated" instead of leaving it out or guessing.

## Colour

| Role | Token | Light | Dark |
|---|---|---|---|
| Page | `background` | `#FFFFFF` | `#0C1210` |
| Panel | `card` | `#FFFFFF` | `#141C18` |
| Quiet surface | `muted` | `#F4F7F5` | `#1A231F` |
| Text | `foreground`, `ink` | `#14201B` | `#EFF5F1` |
| Secondary text | `muted-foreground` | `#56645D` | `#A2B3AA` |
| Action | `primary` | `#0B7F50` | `#4FE0A0` |
| Action, hover and pressed | `primary-hover`, `primary-active` | `#096B44`, `#075537` | `#74E9B5`, `#3ACB8C` |
| Text on pale mint | `primary-dark` | `#086440` | `#8AEDC1` |
| Selected, matched | `primary-soft` | `#E4F6EC` | `#143326` |
| Large pale area | `highlight-wash` | `#F2FAF6` | `#12231B` |
| Line on dark | `spring` | `#4FE0A0` | `#4FE0A0` |
| Border, faint border, field edge | `border`, `border-subtle`, `input` | `#D6DFDA`, `#E6ECE9`, `#C3CEC8` | `#2C3832`, `#222C27`, `#46554D` |
| Success | `success` | `#0A754A` | `#4FE0A0` |
| Warning | `warning` on `warning-soft` | `#935000` on `#FFF3E0` | `#F2B35E` on `#35260F` |
| Information | `info` on `info-soft` | `#1F5FA8` on `#E9F1FB` | `#8CBDF5` on `#16283D` |
| Error | `destructive` on `destructive-soft` | `#C02B1D` on `#FDEEEC` | `#FF8A7D` on `#3B1A16` |

`spring` is too light for text on white. Status colour always comes with a word. The field edge is lighter
than 3:1 against white, so every field also has a visible label and a strong focus ring.

**Dark theme exists on the landing page only**, through the switch in its header. Every other page is light.

## Typography

Figtree for everything on screen. Inter is used only inside CV templates.

| Use | Size and line | Weight |
|---|---|---|
| Landing headline, `type-display` | 40 to 68px / 1.03 | 700 |
| Public section heading, `type-section` | 28 to 44px / 1.1 | 700 |
| App page title, `type-page` | 26 to 32px / 1.15 | 700 |
| Panel heading, `type-title` | 18px / 1.35 | 650 |
| Public introduction, `type-lead` | 17 to 19px / 1.55 | 400 |
| Body | 15 to 16px / 1.6 | 400 |
| Labels and help | 13 to 14px | 400 to 500 |
| Smallest | 12px | 400 to 500 |

Sentence case everywhere. No text under 12px except inside a scaled-down CV preview.

## Shape and spacing

4px steps. 10px corners on controls, 14px on small panels, 16px on cards, 24px on large public panels.
Full rounding is for choice chips and status labels only. Borders separate things. Shadows are for
floating layers and the landing product view.

## Components

| Component | Rule |
|---|---|
| Buttons | Filled green, once per screen. Outline for the next action, pale mint for a small in-row action, plain for the rest. 40px, 36px small, 48px large; at least 44px on touch. Busy buttons keep their width and label |
| Fields | Label above, help below, error below in words. 44px on touch. Never use the placeholder as the label |
| Cards | A card is one thing you can open or act on. Facts and history are rows with a line between |
| Job card | Initial tile, title, company and place, terms, skills held then missing, fit label with one reason, date. No score |
| Fit label | **Good fit**, **Some gaps**, **More information needed**. Logic and tests in `client/src/lib/fit.ts` |
| CV panels | Step bar Edit, Tailor, Review. Tools are tabs inside their step. CV sheet is white on a pale desk |
| Suggestion | "Your line now" beside "Suggested". Copy or accept, never automatic |
| Assistant | HexaCV mark, starters, answer, listing cards, Copy, Ask again, "What it reads" |
| Tables | Head on a quiet surface, a line between rows, one next action per row. On a phone each row becomes a block |
| Filters | Column on the left when wide, one Filters button on a phone. Applied filters stay visible |
| Navigation | App: left bar; on a phone Home, Jobs, Tracker, My CV, More. Public: one bar, Resources menu, Join now |
| Dialogs | For decisions that need an answer. Focus moves in, is held, and returns. Escape closes |
| Drawers | From the bottom on a phone, for filters and More |
| Tooltips | Only for icon buttons, and they repeat the accessible name. Never the only place for a fact |
| Notifications | Bottom of the screen, past tense. Undo where the action can be undone. Errors stay beside the thing that failed |
| Empty states | One drawing, what will appear here, one action |
| CV designs | Four, defined once in `shared/cvTemplates.ts` for screen, PDF and Word. Chosen from thumbnails of the person's own CV |
| Loading | The mark while a page loads. Inside a page, shapes of the real layout or a short status line. Never a made-up percentage |

## Drawings and icons

Six inline SVG drawings in `client/src/shared/ui/Illustrations.tsx`: find, tailor, progress, interview,
empty, growth. `SignInArt` is the sign-in panel's own drawing. Ink line, mint fill, one green climbing line, all from theme colours. Icons are Lucide, 16 or 20px.

## Responsive rules

- Phone first, one column. Tables, side panels and job details restructure instead of shrinking.
- App navigation moves to the bottom under 768px. Jobs shows list and details side by side from 1024px, and
  filters, list and details together from 1360px.
- The job filter and details panes scroll on their own on wide screens. Nothing else scrolls inside a page.
- Everything reachable by hover is also visible or reachable by tap and keyboard.
- Checked at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px.
