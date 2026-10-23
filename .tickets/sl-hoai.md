---
id: sl-hoai
status: open
deps: [sl-rlxf]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [client]
---
# wish-farm: Wishes page (list, reorder, edit, deadline, dependencies, pays-off link, bought)

The wish list in priority order with cost, funded day from the timeline, deadline and the lock/deps flags the old planner showed as icons, written as words. Reorder by moving up and down (drag later). Editor: name, cost, deadline and deferrable, after, pays off (choose a debt expense; cost then comes from its balance). Bought records the real date and price. Storybook stories for every state.

## Acceptance Criteria

Component tests; reordering commits one v1.WishesReordered event; a pays-off wish shows its expense's balance as its cost.


## Notes

**2026-10-23T23:47:47Z**

Look like habits (theme tokens, components), but do not copy its UX: this is a configuration and timeline app, not a tapping app.
