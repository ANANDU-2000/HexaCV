# Test report

> Historical, 26 December 2026. The current report is [E2E_TEST_REPORT.md](E2E_TEST_REPORT.md).

26 December 2026, branch `feat/auto-apply`, Windows.

## Automated

| Check | Result |
|---|---|
| TypeScript | Pass |
| Unit tests | 449 pass in 36 files |
| `npm run build` | Pass |
| `npm run build:functions` | Pass |
| Integration tests (emulators) | Not run: Java is not installed on this machine |

Auto Apply tests use an in-memory database and a stand-in for Google and the AI. They cover: one send only, no duplicate role or address, Test mode, daily limit, sending hours, pause, stop, cancel, deleted post, senior role for a fresher, ended Gmail access, refused and unclear sends, limited retries, interrupted send, old listings, Pro pass, activation, account deletion, sign-in state reuse and header injection.

## In the browser (local app, Auth emulator)

- Auto Apply screen with a test account, two email posts and one website post, at desktop and 375 px: counts correct, no sideways scroll, no console errors.
- Not clicked through: activation, the email list, the admin Auto Apply tab, the hiring post form, the PDF button. Gmail is not configured, so these cannot run end to end here.

## Not tested

- **A real Gmail connection or send.** Needs your Google client.
- **A real AI model.** No `OPENROUTER_API_KEY`, so CV and email quality are unjudged.
- JSearch, a real Firebase project, Cloud Storage, Cloud Scheduler, anything deployed.
- A completed Razorpay payment, refund or webhook.
