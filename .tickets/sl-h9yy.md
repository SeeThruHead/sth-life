---
id: sl-h9yy
status: open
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
