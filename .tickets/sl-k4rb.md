---
id: sl-k4rb
status: open
deps: []
links: []
created: 2026-10-25T04:21:28Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# Wish Farm: when a wish is bought, optionally move its purchase transaction(s) out of the wish's category into a chosen category (Discretionary, set in Settings), then archive the empty wish category (move it to Wishes Funded) so it can be deleted


## Notes

**2026-10-25T04:58:45Z**

Each wish can name its own destination category, overriding the Settings default; e.g. Savings wishes go to House fund, not Discretionary. Payoff wishes (PaysOff a debt) have nothing to move: the payments are already categorised in the debt's own category (e.g. Car payment), so for them only the archive step applies. YNAB API has no hide/delete for categories, so archive = move to Wishes Funded.
