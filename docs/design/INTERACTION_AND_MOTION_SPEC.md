# Interaction and motion

> Replaced on 30 December 2026 by [HEXACV_MOTION_SYSTEM.md](HEXACV_MOTION_SYSTEM.md). Kept for its history.

Motion answers a question: what changed, where did it go, is it working? If it answers none, it is left out.
Everything here is CSS. Framer Motion is not installed and nothing below needs it.

## Timings

| Token | Time | Use |
|---|---|---|
| `--dur-fast` | 150ms | Hover, press, focus, colour, tab underline |
| `--dur-base` | 200ms | Dialogs, sheets, menus, expanding sections |
| `--dur-slow` | 600ms | The landing entrance, once |

Easing is `cubic-bezier(.22, 1, .36, 1)` going in; leaving is 100ms and plain. Only `opacity` and `transform` move.
The one exception is a section opening to its own height. Nothing waits for an animation before it can be used.

With `prefers-reduced-motion`, every change is immediate and nothing repeats.

## Landing

| Moment | Behaviour |
|---|---|
| Hero | Headline is painted at once. The product view rises 24px into place, once |
| Product view | Tabs change what it shows: Home, Find Jobs, CV, Interview. Only on click or arrow key; it never plays by itself |
| Scrolling | Product panels below the fold rise 16px once. Text does not animate |
| Demonstrations | Respond to the visitor's own choices |

## App

| Moment | Behaviour |
|---|---|
| Moving between pages | Immediate; heading present from the first frame |
| Dialog | Fades and scales from 98%, 200ms; focus goes to the first field or the safe button |
| Sheet | Slides from the right, or from the bottom on a phone |
| Tabs | Underline changes in 150ms; panel changes at once |
| Expanding section | Opens to its height in 200ms |
| Button | 1px down when pressed; busy shows a spinner and a present-tense label at the same width |
| Form | Checked on submit, then as each wrong field is corrected. Focus goes to the first problem |
| Toast | Rises 8px, stays 4 seconds, stops while hovered or focused |
| Loading | Under 300ms show nothing new; then a skeleton; past 5 seconds, a line saying what is happening |

## Particular pages

| Page | Interaction |
|---|---|
| CV builder | The sheet updates as you type. The section being edited is marked by its open panel. "Saving…" becomes "Saved" without moving |
| CV suggestions | Old and new wording are shown together, removed and added words marked by strike-through and underline as well as colour. Accept, Edit, Dismiss |
| Versions | Differences are marked the same way |
| Find Jobs | Choosing a job changes the pane and keeps the list still. Save fills the bookmark and says "Saved". Filters open in a sheet and show how many jobs they leave |
| Applications | Changing stage updates the row and the counts together, and can be undone from the same control |
| Interview | One question at a time. Sending an answer keeps it on screen, then feedback appears beneath it |
| Assistant | New messages appear at the bottom and are announced. "Reading your profile and listings" while waiting |
| Auto Apply | Turning on opens a review that lists what will be sent, how many and when. Nothing starts from the switch alone |
| Billing | The button opens Razorpay. Credits change only after the server confirms |
| Deleting | A dialog names the thing and what goes with it. The safe choice has focus |

## Keyboard

Tab order follows reading order. Arrow keys move inside tabs and menus. Escape closes the topmost layer and focus goes
back to what opened it. A "Skip to content" link is the first stop on every page. Cmd or Ctrl with Enter sends in the
assistant and interview practice where the app already supports it.
