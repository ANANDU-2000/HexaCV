# HexaCV: the email application agent

26 December 2026. Approved plan. Nothing is deployed, and no email has gone to an employer.

Upload a CV, set preferences once, activate. HexaCV finds jobs, writes the CV and email, and sends from Gmail while the person does something else. Email comes first; website automation is the later Pro Plus. **Launch is for all India.**

## Where email jobs come from

| Source | Open now | Sampled | Had an application address | Asks for a CV in words | Fresher or intern |
|--------|----------|---------|----------------------------|------------------------|-------------------|
| Infopark, Kochi | about 435 (estimate) | 45 | 45 | 45 | 4 |
| Technopark, Trivandrum | 329 (100 posted this week) | 66 | 66, labelled "Contact Email" | 12 | 14 |
| 27 company job boards | 956 India | all | 0 | 0 | 0 |
| Hacker News hiring, December | 225 posts | all | 43, of which 8 open to India | counted as asking | 0 |

Counted by pattern matching, not by hand. The policy pages read on both parks do not ban automated reading; that is not permission.

**Outside Kerala there is no proven source of email jobs yet.** People there get prepared applications for website jobs ("Needs you") and posts they paste. The site must not promise automatic sending where there are no email jobs.

**Supply target:** 5 or more new eligible email jobs per person per week, measured per profile once the two parks are connected.

## Who may receive a CV

1. **The listing asks for a CV by email:** send automatically.
2. **It only says "Contact Email":** read the full job description, then the company's own official hiring page. If either asks for applications at that address, send automatically.
3. **Still unclear:** prepare the CV and email, and ask the person to confirm once.
4. **A confirmed contact is remembered** for later jobs from the same company, source and address. A changed address is checked again. A person's confirmation counts for that person only; what was found on an official page counts for everyone.
5. **Never** support, general enquiries, privacy, accessibility or other unrelated addresses, even if someone taps confirm.

Goal: after activation, no taps for verified email applications, without giving up recipient accuracy.

Each application keeps the source link, the sentence the address came from, how it was verified, and when.

## Checked before queueing, and again just before sending

- Vacancy still listed, closing date not passed.
- Country, city, experience, level and work permit pass. "US citizens only" blocks.
- Not already sent or queued for this role from any source; one email per address per 30 days.
- The CV is the version that was checked.
- Within daily limit, monthly limit and AI budget.

Walk-in drives are never emailed; they show as "Needs you".

## Status words

`Queued → Sending → Accepted by Gmail | Failed | Unsure`

- **Unsure** is never resent by itself.
- **Accepted by Gmail** does not mean delivered or read.
- **Bounced** and **Replied** are marked by the person. Send permission cannot see the inbox; reading it would need a restricted permission with a yearly security assessment. Not planned.
- No follow-up emails.

## Limits and cost

Pro: 10 a day, 200 a month. Pro Plus (not built): 20 and 400. These are ceilings; nothing suitable means nothing sent.

Recorded AI cost is about $0.0041 for tailoring and $0.0013 for the email, so roughly ₹0.5 to ₹0.8 an application, or ₹100 to ₹160 for 200 a month. Only a few calls so far: measure again in stage 3.

## Stages, one per chat

1. **Safety fixes:** the two recipient faults, the work-permit blocker, no dropped or inflated skill levels.
2. **Infopark and Technopark sources:** adapters in `server/jobs/providers.ts` with a switch per source; new listings only, at most 2 requests a second; the recipient rules above; a permission request to both parks (the owner sends it); the supply report.
3. **Complete the email workflow:** monthly limit and higher admin caps, AI budget checked before model calls, the recheck before sending, cross-source duplicates, disconnect cancels queued sends.
4. **Set up once, then watch:** one activation flow from the existing screens; Home as in [home-mockup.html](home-mockup.html); Find Jobs shows matched, left out with the reason, processed.
5. **Admin:** sends succeeded and failed, AI cost per application, source health.
6. **Go live, each only on the owner's yes:** test send to their own inbox; deploy and secrets; Google verification (started during stage 3); live Razorpay.
7. **Supply beyond Kerala:** other IT parks, employers posting directly, JSearch with a new key. Research starts during stage 3.

Later: cloud-browser website automation as Pro Plus, after filling 20 real forms without submitting. No CAPTCHA bypass, no stored site passwords, no guessed legal answers. LinkedIn is excluded: its rules [do not permit automated activity](https://www.linkedin.com/help/linkedin/answer/a1341387).

## Edge cases: where the code stands

From reading the code and two small probes. Every row still needs its own test.

| Case | Today | To do |
|------|-------|-------|
| Same job from three sources | partly | one record per company and role |
| Same role, different vacancy IDs | partly | show "possible duplicate" |
| Expires after scheduling | done | test |
| US citizens only | **missing** | stage 1 |
| 5 years asked, 1 held | done when the years are read | test |
| careers@ or support@ | **faulty** | stage 1: "questions about your application: careers@" is accepted |
| Address but no CV instructions | **faulty** | stage 1: "write to us at hello@" can be accepted |
| CV edited after scheduling | **missing** | pause and recheck |
| Gmail token expires, rate limit, timeout | done | test |
| Monthly limit | **missing** | only daily and weekly exist |
| AI budget used up | partly | a credit is checked first; no money budget |
| You pause | done | test |
| Two workers, same job | done | also make the limit count safe |
| Recipient replies | not needed | no follow-ups exist |
| You disconnect Gmail | partly | queued items are not cancelled |
| You change location | partly | hand-queued items are not rechecked |

## Google

- Testing mode: [100 test users, and consent expires after 7 days](https://support.google.com/cloud/answer/15549945).
- `gmail.send` is sensitive: [verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) needed, no security assessment. Allow several weeks and prepare early.
