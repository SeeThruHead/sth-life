---
id: sl-a5if
status: closed
deps: []
links: []
created: 2026-10-27T14:32:27Z
type: feature
priority: 2
assignee: Shane Keulen
---
# Demo mode for the suite (Budget and Wish Farm hide amounts)

Shane 10-27: a demo mode so he can show the apps on YouTube without showing his own money or life. It is called "Demo mode" in every app (sth-life, sth-encode, sth-retro). A "Demo mode" switch in Settings, per browser.

- Budget: hide every amount on screen (balances, budgeted, activity, available, reports, the register). Amounts are masked, not randomised; names can stay.
- Wish Farm: the same idea, amounts hidden on screen.
- The other suite apps (habits, meals, projects): decide per app what's personal and hide it the same way.

Different from the existing 'Hide amounts and names from agents' setting (that one redacts what AI agents read); demo mode only changes what the screen shows, and the two can share the redaction helpers. Nothing stored changes.

Check: stories and an e2e scenario with demo mode on, asserting no real amount appears in the page text.

## Notes

**2026-10-27T15:34:14Z**

Built: framework client/Demo.ts (maskAmounts over the rendered view: $ amounts in text, title, aria-label, placeholder, alt become $•••, sign included; inputs holding a plain number show ••• and are read-only; isOn/remember in localStorage 'demo-mode'). Wish Farm and Budget: 'Demo mode' switch in Settings (group 'Showing the app'), read before the first render in main.ts, applied at AppView's root. Decisions: Habits has no amounts and its names are its content, so no Demo mode; meals and projects are not built yet and decide when they are. Tests: framework unit tests; app and settings logic tests; stories with Demo mode on (Wish Farm phone and desktop app, Settings; Budget budget page and account register on sample data, Settings); e2e: Wish Farm seeds a plan with recognisable amounts over MCP and checks the timeline, calendar, setup list, an open editor's fields and a reload, then that turning it off brings them back; Budget's live page has no amounts yet, so its e2e checks the switch survives a reload. When Budget's screens are wired to live data, its e2e gains the same no-amount check.
