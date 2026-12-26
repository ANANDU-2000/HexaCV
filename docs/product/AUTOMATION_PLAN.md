# Automation plan: email first, website automation later

26 December 2026, second version, with your corrections. Nothing is deployed. No email has gone to an employer.

## The headline: the email-job supply is not there yet

What I measured today. "Takes email" means the text gives an address to send a CV to.

| Source | Looked at | Takes email | Open to India | Junior or intern |
|--------|-----------|-------------|---------------|------------------|
| 27 company job boards (Greenhouse, Lever) | 956 India jobs | 0 | 0 | 0 |
| Hacker News "Who is hiring", December | 225 posts | 43 | 8 | **0** |
| Same, November | 231 | 34 | 4 | 0 |
| Same, October | 247 | 26 | 4 | 0 |
| Remotive public list | 11 jobs | 1 | not checked | 0 |
| Jobicy public list | 100 jobs | 2 | not checked | 1 |
| RemoteOK public list | 100 jobs | 0 | 0 | 0 |

**An autonomous email product for Indian early-career people is not proven.** These are samples, counted by pattern matching, not by hand.

Not yet tested:

- **JSearch.** Needs your new RapidAPI key.
- **Employers posting directly to HexaCV.** The cleanest source: they state the address themselves. It has to be built and employers have to come.
- **College placement cells and hiring groups**, only with the owner's permission.
- **India's National Career Service.** One search found no public API.

Excluded: LinkedIn. Its rules [do not permit automated activity](https://www.linkedin.com/help/linkedin/answer/a1341387).

**Supply test, the go or no-go** (run it beside the safety fixes; it needs only your key): for three real profiles, count new eligible email opportunities over 7 days. My proposed bar: **5 or more per person per week**. Below that, do not sell ₹299 as automatic applying. Sell ready-to-send applications and keep sending as an extra.

## When HexaCV may send

All of these, checked when queued **and again just before sending**:

1. The source itself asks for a CV or application by email, or you confirmed the address and instructions yourself. An address on a company site is not enough. support@ and similar are never used.
2. The vacancy is still there and the closing date has not passed.
3. Country, city, experience, level and work permit all pass. "US citizens only" blocks.
4. Not already sent or queued for this role or address, whatever source it came from.
5. The CV is the version that was checked. If it changed, pause and check again.
6. Within daily limit, monthly limit and AI budget.

Each application keeps the source link, the original instruction, where the address came from and whether it was confirmed.

## Status words

`Queued → Sending → Accepted by Gmail | Failed | Unsure`

- **Unsure** is never resent by itself. You check your Sent folder.
- **Accepted by Gmail** does not mean delivered or read.
- **Bounced** and **Replied** are marked by you. With send permission only, HexaCV cannot see your inbox. Reading it needs `gmail.readonly` or `gmail.metadata`, which I believe Google treats as restricted (not confirmed today), with a [yearly third-party security assessment](https://support.google.com/cloud/answer/13465431). Not planned.
- No follow-up emails are sent.

## Limits

| | Pro | Pro Plus (not built) |
|--|-----|----------------------|
| Daily maximum | 10 | 20 |
| Monthly maximum | 200 | 400 |
| AI budget | set by admin | set by admin |
| Sending hours and time zone | yours | yours |

These are ceilings. Nothing suitable means nothing is sent.

**Price risk:** the real AI cost of one application is not recorded today. At ₹1.50 each (a guess), 200 applications cost ₹300, more than the ₹299 pass. Record the real cost first, then fix the monthly maximum.

## Your edge cases: where the code stands

Your table has 18 rows. From reading the code and two small probes. **Every row still needs its own test**, including the ones marked done.

| Case | Today | To do |
|------|-------|-------|
| Same job from three sources | partly | one record per company and role, any address |
| Same role, different vacancy IDs | partly | show "possible duplicate" instead of silently merging |
| Expires after scheduling | done | test |
| US citizens only | **missing** | block on citizenship and work permit words |
| 5 years asked, 1 held | done when the years are read | test |
| careers@ or support@ | **faulty** | "questions about your application: careers@" is accepted today |
| Address but no CV instructions | **faulty** | "write to us at hello@" can be accepted |
| CV edited after scheduling | **missing** | pause and recheck |
| Gmail token expires | done | test |
| Gmail rate limit | done | test |
| Send times out | done | test |
| Monthly limit | **missing** | only daily and weekly exist |
| AI budget used up | partly | one credit per application is checked first; no money budget |
| You pause | done | test |
| Two workers, same job | done | also make the limit count safe |
| Recipient replies | not needed | no follow-ups exist |
| You disconnect Gmail | partly | nothing is sent, but queued items are not cancelled |
| You change location | partly | automatic items are rechecked; hand-queued ones are not |

## Google

- Testing mode: [100 test users, and consent expires after 7 days](https://support.google.com/cloud/answer/15549945). Automation would stop weekly until verified.
- `gmail.send` is a sensitive scope: [verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) is needed, no security assessment.
- Time: estimates differ (3–5 business days in one Google page, 10 in your review). Plan for several weeks. **Start preparing now:** verified domain, privacy policy, demo video, reason for the permission.

## What you see

One screen: what happened while you were away, today's timeline, limits, pause. The two routes are not named. A website job appears as **Needs you**. Free users prepare and copy by hand. Mockup: [home-mockup.html](home-mockup.html).

## Website automation (Pro Plus, after email)

| Option | Laptop off | Verdict |
|--------|-----------|---------|
| Official ATS APIs | yes | submitting needs the employer's key: partners only |
| Permitted integrations | yes | later, a sales effort |
| Chrome extension | no | needs an open computer browser |
| Cloud browser | yes | Pro Plus, after filling 20 real forms without submitting |

No CAPTCHA bypass, no stored site passwords, no guessed legal answers. Rough cost, not measured: ₹130–700 per person at 100 applications a month.

## Order

1. Eligibility, recipient and factual accuracy. *Supply test beside it.*
2. Complete the email workflow.
3. Prove persistent sending to your own inbox.
4. Decide on supply using the test.
5. Google verification (preparation starts during 2).
6. Razorpay and deployment.
7. Pro Plus cloud browser.
