---
id: sl-wgav
status: closed
deps: [sl-750h]
links: []
created: 2026-10-31T16:02:27Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-iwfd
---
# Wish Farm shows the travelled date

Wish Farm's today already comes from its server, so its timeline moves with the suite clock. While travelling it shows the same banner as Budget with the travelled date, built in Storybook first.

## Acceptance Criteria

Story with the banner, sheets read; e2e or server test that the plan's today is the travelled day; wish-farm:check 100%.


## Notes

**2026-10-31T16:46:16Z**

Wish Farm reads the travelled clock (framework client TimeTravel) and shows the same banner with the plan's today; stories 'App on a phone/desktop, time travelling', sheets read at ~/tmp/storybook-sheets/wish-farm/2026-10-31T16-45-58-551Z. longDay moved to kernel Day so both apps write the day the same way. Logic suite 100 passed; component suites left to CI.
