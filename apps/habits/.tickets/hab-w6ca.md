---
id: hab-w6ca
status: closed
deps: []
links: []
created: 2026-10-26T22:28:35Z
type: feature
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# A habit's menu: long-press on a phone opens an action sheet, ••• on desktop opens a dropdown

Shane picked from the five mockups: desktop gets a ••• on each row opening a dropdown anchored to it; phone gets the bottom action sheet on long-press. Items: Put off to later this week, Mark done, Undo today's tap, Open habit. Holding no longer undoes; it opens the menu.


## Notes

**2026-10-26T22:28:35Z**

Actions come from the row's state (client/lib/rowActions.ts): put off only today and not done; take back when deferred; mark done unless done; undo when logged; avoided habits get record or take back a slip; count habits say add one or take one back; open habit always. The sheet opens on hold (iOS has no contextmenu on touch) and on contextmenu (Android long-press, desktop right-click). The click that ends a long-press lands on the backdrop or an item, so the menu ignores clicks until a press starts inside it. The ••• leaves a decided press so its click doesn't log the row. The dropdown is pinned to its ••• by the PlaceMenu mount (fixed position, flips above near the bottom). E2E: hold-then-choose for slip, undo and take one back, and the menu puts a habit off on desktop and phone; 68/68.
