# Auto Apply

The person sets rules once, connects Gmail and activates. A server job does the rest, so no browser needs to be open once deployed.

```
Company boards, JSearch, pasted hiring posts
  -> hard eligibility (level, years, city or remote, job type, salary, excluded companies)
  -> an address given for applications?  no -> listed under "Apply on their website"
  -> tailored CV PDF + email -> queue (waits for the review delay) -> checks -> Gmail -> tracker
```

## Parts

| Code | Does |
|---|---|
| `server/recipients` | Accepts an address only with an application instruction; refuses accessibility, fraud, privacy, support and no-reply addresses. Never guesses |
| `server/hiring` | Private hiring posts a person pastes and confirms |
| `server/gmail` | OAuth with `gmail.send` and the email address only; token encrypted with AES-256-GCM and tied to its owner |
| `server/automation` | Rules, matching, preparing, the queue, sending, the worker |
| `server/functions.ts` `autoApply` | Runs the worker every 5 minutes (Cloud Scheduler) |

Locally, `LOCAL_SCHEDULER=true` (set by `scripts/dev-local.mjs`) runs the worker every minute.

## Rules that stop bad sends

- Off until the person activates it. Turning Test mode off asks for activation again.
- One queue item per person, company, role and address: a reposted job is not mailed twice. No second email to one address within 30 days.
- An item is claimed in a transaction before Gmail is called.
- Checked again just before sending: still active, Gmail connected, job listed, same address, deadline, preferences, not already applied, sending hours, daily and weekly limits.
- If Gmail's answer is unclear, or a run dies mid-send, the item becomes "Check your Sent folder" and is never resent by itself.
- A busy Gmail is retried at most 3 times. A refusal is "Failed". Ended access pauses everything.

## Settings (Admin, Auto Apply)

Stored in `config/automation`: on or off, Pro pass required, Test mode for everyone, daily and weekly maximums, review delay, listing age, extra email direction. The AI model is on the AI cost tab.

## Data

`automationRules`, `automationQueue`, `automationLog`, `hiringPosts`, `cvFiles`, `gmailConnections`, `gmailStates`, `gmailPending`, `config/automation`, `locks/automation`. Queries use a single field, so no new indexes. Export and account deletion include them; the Gmail token is never exported and is revoked on deletion.

## Limits to know

- A run prepares at most 3 new emails across all users and sends at most 20, one per person. That is roughly 850 prepared emails a day; raise `PREPARE_PER_RUN` before growing past that.
- The queue is filtered in memory. Fine for thousands of items.
- No web forms are filled and nothing is read from LinkedIn.
