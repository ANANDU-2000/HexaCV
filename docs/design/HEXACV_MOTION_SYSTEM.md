# HexaCV motion system

Motion shows what changed. If it shows nothing, leave it out. CSS and SVG only, no animation library.
It replaces [INTERACTION_AND_MOTION_SPEC.md](INTERACTION_AND_MOTION_SPEC.md) where the two disagree.

## Timing

| Token | Value | Use |
|---|---|---|
| Press | 120ms | Button moves slightly under the finger |
| `--dur-fast` | 150ms | Hover, focus, colour, tab line, chevron |
| `--dur-base` | 200ms | Dialogs, menus, panels, opening a section |
| `--dur-slow` | 420ms | Product view on public pages, once |
| `--ease-hx` | `cubic-bezier(.22, 1, .36, 1)` | Everything that arrives |

Line drawings are the exception: they take up to 900ms, play once, and never delay content or input.

## Classes

| Class | Moment | Time |
|---|---|---|
| `hx-mark-intro` | Logo on the landing page: the path cuts through, then the name appears | 460ms + 320ms, once |
| `hx-mark-loading` | A page is loading: the mark's crossbar climbs | Repeats only while waiting |
| `settle-in` | Landing opening text, in three steps 120ms apart | 420ms, once |
| `hx-swap` | The CV preview changing design | A short fade |
| `hx-draw` | The climbing line and the drawings trace themselves | 900ms, once |
| `hx-press` | Any control being pressed | 120ms |
| `hx-pop` | A tick or a saved state landing | 220ms |
| `hx-panel-in` | A panel or result replacing another | 200ms |
| `hx-added`, `hx-removed` | New wording and struck-out wording | No movement; colour and line |
| `hx-dot` | Assistant is answering | Repeats only while waiting |
| `hx-shimmer`, `hx-spin` | Loading | Repeats only while waiting |

## Rules

- Content is in the page and readable without waiting for scroll or script.
- Input works while anything is moving.
- Only waiting states repeat, and they stop when the answer arrives. No parallax, tickers, floating shapes or autoplaying carousels.
- No fake progress. A bar shows a counted amount, such as 4 of 5 profile parts.
- With `prefers-reduced-motion: reduce`, everything appears in its final state.

See it: open `/` for the logo and hero line, press a skill in "Know where you stand", save a job, or send
the assistant a message. The mark alone is `client/public/brand/hexacv-mark-animated.svg`.
