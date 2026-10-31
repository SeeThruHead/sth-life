---
id: bud-wynv
status: closed
deps: []
links: []
created: 2026-10-31T04:08:14Z
type: bug
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Phone inspector sheet keeps its scroll after the content shrinks, hiding its heading

After deleting a target on the phone, the inspector sheet stays scrolled down, so the category's name and the close button sit half under the filter chips (~/tmp/ralph/bud-27dj/bud-uvxo/phone-2-removed.png). The sheet should start at its top when it opens and keep its heading reachable.


## Notes

**2026-10-31T05:04:31Z**

Proof. (1) budget:check green, 100% in every suite. The inspector's heading (category name, group, close button) is sticky at the top of the panel, on its own background, so a sheet left scrolled after its content shrinks (deleting a target) keeps the name and close button in view; the panel opens at its top as before. (2) e2e 70 passed on desktop and iphone, including the new 'The inspector keeps the category's name in view after its target is removed', which scrolls the panel to its bottom, deletes the target and requires the heading to keep its full top padding inside the panel (it failed on iphone at 7px before the fix). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-wynv/{desktop,phone}-{1-editing-scrolled,2-removed-scrolled}.png.
