---
id: sl-e0az
status: open
deps: []
links: []
created: 2026-10-28T22:12:31Z
type: epic
priority: 1
assignee: Shane Keulen
---
# Habit rewards: money on a habit's perfect week, held and paid out by Wish Farm (first cross-app feature)

Spec: docs/specs/habit-rewards.html (draft, open questions at the end). Habits judges a habit's week; Wish Farm holds the weekly amount and pays it to Discretionary or the treat being funded when the week is perfect, or to a savings wish when it isn't. YNAB follows through Wish Farm's keep-in-step. Habits and Wish Farm talk only in published events.


## Notes

**2026-10-28T22:34:56Z**

Spec rewritten 2026-10-28 (docs/specs/habit-rewards.html): three kinds of unit (domain app, flow, connector); part 1 the ynab connector with Wish Farm moved onto the Budget contract; part 2 habit rewards as the first flow, mounted into Habits and Wish Farm through slots.
