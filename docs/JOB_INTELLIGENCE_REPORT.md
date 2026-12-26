# Job listings: what was measured

26 December 2026, from the 27 configured company boards (Greenhouse and Lever). Rerun with `npx tsx scripts/measure-jobs.mts 25`.

| Measure | Result |
|---|---|
| Open India listings | 956 (27 sources, 0 failed) |
| With a publication date | 956 (100%) |
| With a recognised city | 901 (94%) |
| With years of experience read | 790 (83%) |
| With a seniority level read from the title | 713 (75%) |
| Tech roles | 372 (39%) |
| With an email address for applications | **0** |
| Published in the last 3 / 7 / 14 days, roughly | 14 / 37 / 106 |
| Published more than 14 days ago | 850 |

## Sample of 25

A random 25 were compared with their listing text, and each link was opened by script.

- First run: 25 of 25 links answered. It showed the experience reader missing "6+ years in ..." and "3-6 years", and once reading "Overall 10+ years" as 2. That was fixed.
- Second run: 24 of 25 links answered 200; one Coinbase page answered 403 to the script (it blocks automated requests). No wrong experience figure was seen; 6 listings had none read, and 5 showed no years text.
- Not done: the sample was not compared by eye with each company's web page.

## What this means

- These boards alone will not feed automatic email: none of the 956 asks for applications by email. Emails come from hiring posts people add, and from whatever JSearch returns (not measured: no `RAPIDAPI_KEY`).
- Most board listings were published weeks ago but are still on the board. Auto Apply ignores listings older than 14 days; change that in Admin.
- A closed job drops out when its company board stops listing it, checked hourly once deployed.
