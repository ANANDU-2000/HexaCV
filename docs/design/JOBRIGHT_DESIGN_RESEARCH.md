# Jobright design research

Public pages only, opened in a browser on 30 December 2026 at 1440px and 390px wide. Nothing behind
sign-in was seen, so this file says nothing about Jobright's own dashboard, job list, tracker or settings.

**Screenshots are not committed.** This repository is public and the pages are Jobright's copyright. Each
section links to its source and describes what was there. The measurements below are computed styles read
from the page, rounded.

## Shared traits

| Trait | Observed |
|---|---|
| Typography | Home: Titillium Web, H1 38/46px in two weights, H2 80px in capitals. Inner pages: Inter, H1 64/72px bold with -2.2px tracking, H2 48/60px in capitals, H3 40/48px, body 16/24px grey `#555`. Navigation 13px |
| Colour | Bright green `rgb(0, 240, 160)`, pale lime-to-mint washes, black for actions, white canvas, grey panels |
| Actions | Black pill, 28px radius, 36 to 40px high, 14px semibold; on inner pages a circled chevron at the end |
| Hierarchy | Promise, one action, product picture, three-word value strip, alternating evidence rows, steps, comparison, proof, questions, closing action |
| Spacing | Large gaps between sections (roughly 100 to 160px on a wide screen), tight groups inside a section |
| Signature shapes | Grey panels with one square corner and three large round ones; laurel badges; a bird mascot |
| Interaction | Sections reveal on scroll, carousels, a moving job ticker, accordion questions |
| Mobile | H1 and H2 fall to 24 to 32px, one column, menu button with Sign in and a black Join pill in the bar |

Two weaknesses worth learning from: many sections stay blank until a scroll script runs (home, Orion,
autofill and resume matcher came out part-empty in a full-page capture), and the interview page broke
into one-word columns when captured at 390px. The second may be a capture effect, not what a phone shows.

## Page by page

| Page | Layout and hierarchy | Interaction and mobile | HexaCV adopts | HexaCV does differently |
|---|---|---|---|---|
| [Home](https://jobright.ai/) | Pale green hero; product video in a browser frame on the left, promise on the right; user counts with dotted leaders; job ticker; feature cards with tilted job cards and percentage rings; testimonials; quote; questions; line-art close; four-column footer | Ticker and carousel move by themselves; cards stack on a phone | Product beside the promise, pale green opening, plain questions, organised footer | No counts, rings, ticker, testimonials or press quotes, because HexaCV has no verified ones |
| [AI agent](https://jobright.ai/ai-agent) | Promise, product card, stages of a search, evidence rows | Scroll reveals | One page explaining the whole search in order | States that the person approves; nothing is called autonomous |
| [AI resume builder](https://jobright.ai/ai-resume-builder) | Gradient hero with product card right; **Edit, Tailor, Review** strip with vertical rules; alternating rows; numbered steps | Rows collapse to text then picture | The three-verb strip, and Edit, Tailor, Review as the real structure of My CV | The product picture is a working HexaCV component with labelled example data |
| [AI job match](https://jobright.ai/ai-job-match) | Resume, Fit, Goals strip; preference chips; table of CV against job | Chips look tappable | Comparison of profile against listing, chips for skills held and missing | Words instead of a score, always with evidence |
| [AI job apply](https://jobright.ai/ai-job-apply) | Small label over each heading; states that the person makes the final submission | Accordion questions | Review-first wording | Keeps Auto Apply (email) and Autofill (browser) as two named things |
| [Resume templates](https://jobright.ai/resume-templates) | Gallery of cards: name, note, tags | Two columns fall to one | Choosing a CV design from pictures | Four tested designs, shown with the person's own CV |
| [Job autofill](https://jobright.ai/job-autofill) | Side panel over a form: supported notice, completion bar, field checklist | Scroll reveals | The per-field checklist of what is filled and what is left | No completion percentage and no list of supported sites, because none was tested |
| [Orion copilot](https://jobright.ai/orion-copilot) | Chat card with the mascot; example questions | Scroll reveals | Example questions, answers that carry job cards | The assistant uses the HexaCV mark and says what it reads |
| [Interview](https://jobright.ai/interview-landing) | Practice, Company, Guidance strip; four step cards with arrows | See the note on mobile above | Question-by-question practice, a strip of steps | No mock-interview video or success claims |
| [Resume job matcher](https://jobright.ai/resume-job-matcher) | Paste, compare, read the result; two-column questions | Scroll reveals | Requirement beside the CV line that shows it | "Shown in your CV" or "Not found", never a percentage |

## What was not copied

Logo, bird, illustrations, screenshots, wording, testimonials, code, the exact green, capitals for
headings, the one-square-corner panel and the black pill button.

## Other sources

Refero MCP was connected and used, with its design skill. The Frontend Design skill was used for direction
and self-review. References that shaped decisions:

| Reference | Used for |
|---|---|
| Handshake (screens `e2e6fbe4`, `42f82ad6`) | List beside details; "At a glance" facts |
| LinkedIn filters (flow 345) and Peerlist (`5b05dfc1`) | Filter grouping |
| Teal (screens `ba3a8dfc`, `c496771f`; flow 2720, read in full) | CV and cover letter workspace |
| Grammarly suggestion review (flow 1872, read in full) | Your line beside the suggestion, and undo |

No Refero style was read in full this time: the visual lead was fixed by the brief.
