---
id: bud-zo0m
status: closed
deps: []
links: []
created: 2026-10-25T17:41:33Z
type: task
priority: 2
assignee: Shane Keulen
tags: [qa, ui]
---
# Placement stories: budget popovers, menu, inspector and phone layout checked at 1440, 1024, 960 and 390 wide

QA's manual bud-0u8l placement checks as Storybook play tests, run in test:components (check and CI). Each story pins its viewport through addon-vitest's viewport global, so the checks run at the real window size, not the 1200x900 default. Desk (app layout with sidebar): category names at least 40px, target icon never over the status, Available inside the window, no sideways scroll; Assign, Ready to Assign breakdown, new category group, and Move money and Activity on the last row open inside the window; selecting a category shows the inspector inside the window, beside the table when wide, as an overlay with a close button when narrow; Escape clears the selection; right-click menu on the last register row, near the left and near the right edge, stays inside. Phone (unframed, 390x844): table and register fit across, tab bar inside, popovers and the inspector sheet inside. When the real budget page is wired to data, move these into e2e against the app stack.


## Notes

**2026-10-25T17:52:19Z**

life-dev 2026-10-25, P1 and P2 fixed: popovers, menus and submenus are placed again whenever their size or the window changes and once fonts finish loading (a ResizeObserver plus a resize listener, released when the panel closes); budget--edges knocks an open popover off-screen, fires a resize and checks it comes back, and fails without the listener. The 'Needs a Category' chip shrinks with its column and its label ends in an ellipsis.
