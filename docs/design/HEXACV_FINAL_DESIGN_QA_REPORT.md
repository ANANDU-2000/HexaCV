# HexaCV final design QA report

31 December 2026, branch `feature/hexacv-complete-brand-redesign`. The page list, with status and checks for every
route, is in [HEXACV_VS_JOBRIGHT_DESIGN_AUDIT.md](HEXACV_VS_JOBRIGHT_DESIGN_AUDIT.md). The first round is in
[HEXACV_VISUAL_QA_REPORT.md](HEXACV_VISUAL_QA_REPORT.md).

## Completed on this branch

| Area | What changed |
|---|---|
| CV designs | Classic, Modern, Traditional and Compact. The picker draws the person's own CV in each. The choice is saved, can be undone in the editor, and is used on screen, in PDF and Word, in applications and in Auto Apply |
| Tracker | Sort by last change, company, follow-up and more; retry when the list fails |
| Saved jobs | Search, filter and sort, with a message when nothing matches |
| Interview | "Worth another go" lists low-rated answers that still have a try left |
| Sign in | Show password, drawing, logo in line with the text |
| Payment result | Says what to do when signed out or when the check fails |
| Brand | Mark while a page loads, on the error page, and `brand/favicon.svg` |
| Motion | Opening text staggers, sections move slightly on scroll, preview fades between designs, job cards lift |
| Editor | Undo and Redo sit beside "Saved", so they no longer wrap on a phone |

## Build and tests

| Command | Result |
|---|---|
| `npm run check` | Passed |
| `npm test` | 763 passed, 66 files |
| `npm run test:integration` (Firebase emulators, stand-in services) | 19 passed, 2 files |
| `npm run build` | Passed, 44 prerendered pages |
| `npm run build:functions` | Passed |
| Lint | The project has no lint command |

## Responsive

The routes marked 9W in the audit had no sideways overflow at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px.
The design picker was measured open at the same widths. Phone sizes are browser windows, not real phones.

## Accessibility

Checked by script and keyboard in Chrome. This is not a full WCAG 2.2 AA audit.

- One main heading and landmark per page, controls and fields named, measured text contrast: no failures.
- Password toggle, design picker, dialogs and the return of focus work by keyboard.
- With reduced motion on, the opening text and loading mark are still, and no text stays hidden.
- Fixed: CV thumbnails had links inside buttons.
- Left: the tracker's "All" tab is 42px wide and Admin's "7D" button 40px, against our own 44px target. Tracker
  titles and Admin switches are 24px high, and some Admin links are 16px.

## Functional results

Run against a local server with test accounts, in-memory data and a stand-in AI.

| Flow | Result at 1440 and 390px |
|---|---|
| Upload a CV, choose each design, download PDF and Word | Passed. Each sample PDF is one page of selectable text with no pictures |
| Undo a design; keep it after reload; change it on the CV page | Passed |
| Prepare an application | Passed; it uses the CV's design |
| Tracker stage, follow-up and sorting | Passed |
| Save three real listings, then sort, filter and search | Passed |
| Assistant, interview, retry list, skill gaps, suggestions | Passed |
| Payment page when its check fails | Passed |
| Setup | Passed at 390px |
| Extension code on a local form, 18 checks | Passed; it never submits, and leaves passwords and Aadhaar empty |

## Screenshots

- [Before and after: sign in, tracker, saved jobs, editor](qa-brand/round-2-before-after.webp). Test data differs between the two.
- [Design picker, CV page, page loading, page failed](qa-brand/round-2-new-states.webp)
- [The four designs, from the downloaded PDFs](qa-brand/round-2-cv-designs.webp)
- All other pages: links in the [first report](HEXACV_VISUAL_QA_REPORT.md#before-and-after)

## Not verified

- A real AI provider, Gmail, Outlook or Razorpay, including test-mode checkout.
- The extension installed in Chrome, or on any real employer or applicant-tracking site.
- Any applicant-tracking system reading the PDFs. No design is promised to pass one.
- Safari, Firefox, a real phone, a screen reader, or page speed.
- The production site. Nothing was deployed.

## Known limits

- CVs with letters outside the Latin alphabet cannot use the designs; they download in one look, and the picker says so.
- Job search has no employment-type filter, because the server does not offer one.
- The tracker list does not show which CV was used; the application page does.
- Interview role and years come from the profile.
- The dark theme covers the landing page only.
- No trademark search has been done for the logo.
