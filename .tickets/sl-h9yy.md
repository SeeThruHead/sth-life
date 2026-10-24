---
id: sl-h9yy
status: closed
deps: [sl-o7mc]
links: []
created: 2026-10-24T14:05:10Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-g7kz
---
# Wealthsimple source: a Playwright session that logs in (surviving two-factor) and reads the activity page each day; first check what export Wealthsimple offers besides monthly statements


## Notes

**2026-10-24T14:07:00Z**

2026-10-24: 2FA is the main risk for any automated Wealthsimple login. Plan: persistent browser profile so the device stays trusted; when the session expires, Bank Feed notifies Shane to enter the code in its UI and resumes; manual export or upload stays the fallback.

**2026-10-24T14:08:13Z**

2026-10-24 Shane: giving out the password is never an option (ToS and fraud protection). Wealthsimple terms s3 forbid sharing credentials; s7.3 forbids scraping by any method, which rules out a Playwright session reading the activity page too. Rescoped: parse files Shane downloads himself (activity export if one exists, else statements), with a reminder to download.

**2026-10-24T14:10:53Z**

2026-10-24: Wealthsimple has no CSV export; Cash activity is available as a monthly statement in HTML or PDF. Scope: (1) paste parser for the activity page (reads the HTML clipboard flavour, preview before saving, idempotent on date+amount+description+occurrence) for the current month; (2) monthly HTML statement parser, PDF only if HTML is missing. Needs real samples from Shane.

**2026-10-24T14:22:29Z**

2026-10-24 Shane: the paste parser must survive small layout changes. Anchor on what can't change: money amounts (sign, $, digits, currency), dates (Today/Yesterday/month-day-year headers, or a date on the line); the name is the nearest preceding line that isn't an amount, date, status (Pending), account label or known transaction type; skip everything else. Validate with the running balance: each row's balance minus its amount equals the next older row's balance; a break means a row was misread, so show it instead of guessing. Fixtures: real pastes with deliberately shuffled or extra lines.

**2026-10-24T14:23:36Z**

2026-10-24: scope is now the activity-page paste only; monthly statements have their own ticket (sl-ldr2) since Wealthsimple does give a CSV there.
