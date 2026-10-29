---
id: sl-lsut
status: open
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# Suite end-to-end: a perfect week funds the treat, a missed week funds the saving


## Notes

**2026-10-29T00:04:14Z**

What it needs (found while building sl-yje2): rewards only work for a person the apps share, so a password account (app-prefixed) is refused with a reason; the scenario needs a stub OIDC issuer the suite's Habits and Wish Farm both trust, so one person signs into both. Habits scores a week only after it closes (hourly WEEK_SCORES cron and at start-up), so the scenario needs a controlled clock or a start-up after a week closes. YNAB comes from the connector's FIXTURES. Then: start a reward from the habit sheet, see the week holding, close a perfect week, see Wish Farm's slot say the treat got $250.
