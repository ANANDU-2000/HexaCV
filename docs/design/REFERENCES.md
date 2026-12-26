# Design references

Screens studied in Refero for the job search redesign (phase 6), and what was
done with each. References inform structure and behaviour only. Colours, type
and copy are HexaCV's own "Ledger" tokens in `client/src/index.css`: paper
`#FBF8F3`, ink `#1C1B18`, green `#123832`, terracotta `#C5622A` for the main
action, Fraunces headings, Public Sans text.

IDs are Refero screen or flow IDs.

## Job list and detail

**Handshake** (`e2e6fbe4`, `2d05ef42`)

- Works: list column beside a detail pane; "At a glance" facts with an icon per
  row; save, share and apply together under the title.
- Why: comparing jobs needs no page loads and no lost place in the list.
- Adapt: two panes from 1024px; facts as a two-column grid; prepare, apply and
  save in one row.
- Reject: announcement banners above the results, employer promotion, share.
- Decision: built in `pages/Jobs.tsx` and `components/jobs/JobDetailView.tsx`.
  Below 1024px one job fills the screen, with "All jobs" returning to the same
  scroll position. The pane is the one nested scroll allowed by
  `DESIGN_STRICT.md`.

**LinkedIn iOS** (`099fe737`)

- Works: title, company, facts, then Apply and Save before the description.
- Why: the decision happens near the top on a phone.
- Adapt: same order; "Prepare my application" leads, since that is what HexaCV
  adds.
- Reject: premium upsell lines and connection counts.

## Filters

**LinkedIn** (`b9ed21b7`, `0ed16707`), **Handshake** (`42f82ad6`)

- Works: a few filters in view; a sheet whose button says how many results it
  will show.
- Why: people can tell whether a filter is too narrow before closing the sheet.
- Adapt: inline controls from 768px; on phones a "Filters (n)" button opening a
  bottom sheet with "Show N jobs" and "Reset".
- Reject: dozens of options, promoted labels, filters the data cannot support.

## Saved jobs

**Handshake** (`0a9a010c`), **Peerlist** (`ad9ae16e`)

- Works: a count in the heading, quiet divided rows, the next action on the row,
  an empty state that says what to do.
- Adapt: one bordered list with Prepare, Apply and Remove on each row.
- Reject: profile completion cards in a side column.

## Application tracker

**Teal** (`cc01970e`)

- Works: stages with counts across the top that also filter.
- Why: shows where everything stands and narrows it in one tap.
- Adapt: a bar of counts that wraps to two rows of four on phones. The chosen
  stage is in the address, so Today can link to it.
- Reject: guided tour overlay, dense table, chevron shapes.

## Today (home after login)

**Teal** (`541a0db4`, `afc4708d`), **Homerun** (`d059b873`)

- Works: a greeting, what needs doing now, and a short setup checklist that
  goes away when finished.
- Adapt: setup steps, "Waiting on you", pipeline counts, then jobs that fit.
- Reject: weekly goals, charts, video onboarding, upsell panels.

## Upload and payment flows

**Cursor upgrade** (flow `9923`)

- Works: plan cards, hosted checkout, return to a page that shows the new plan
  and the next thing to do.
- Decision: the billing page and success page already follow this; no change.

**Handshake document upload** (flow `8772`), **Teal onboarding** (flow `2682`)

- Adapt: the empty CV Studio offers one clear way to upload or start.
- Reject: a long onboarding tour before anything can be used.

## Landing page

Paraform and Titan styles (serif headlines, calm paper, real product shots) are
kept for the landing page work in phase 7. Their imagery and palettes are not to
be used.

## Navigation

- Desktop sidebar: Today, Jobs, Saved jobs, Applications, CV Studio, Career
  profile, Plan & billing (and Admin for admins).
- Phone tabs: Today, Jobs, Applications, CV, Me. "Me" holds career profile,
  saved jobs, plan and billing, settings and log out.
- CV tools (match, ATS check, review, job description, cover letter) moved off
  the sidebar and are listed in CV Studio.

## Widths checked

375, 390, 430, 768, 1024, 1280 and 1440px, in a local run with sample data.
No sideways scroll was found on the main screens. Not checked: a physical phone,
iOS Safari, and the builder and admin screens.

## Open point

White text on terracotta `#C5622A` has a contrast of about 4.1:1, just under the
4.5:1 that WCAG AA asks for normal-size text. The token is unchanged; darkening
it slightly (about `#B45621`) would pass.
