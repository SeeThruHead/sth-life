---
id: hab-2ctz
status: closed
deps: []
links: []
created: 2026-10-26T21:55:37Z
type: bug
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# The defer swipe hitches on a phone, drags deferred rows, and needs too far a pull

Shane on hab-9cvx: on the phone the drag hitches, stops and refuses to go, then sometimes works; a deferred row can still be dragged; it should take 30% of the row and then trigger by itself.


## Notes

**2026-10-26T21:55:37Z**

Cause: every pointermove went through update and redrew the whole app, and FoldKit has no pointercancel handler, so when the browser claimed the touch for scrolling the drag froze. Now the gesture lives on the row (SwipeToDefer mount over a pure state machine in client/lib/swipe.ts): it locks direction after 8px, follows with a CSS variable (no redraw per move), springs back on lift or pointercancel, and commits on its own at 30% of the row. data-swipe gates it: only today, not avoided, not done, not deferred. A move the press has already let go of returns the same model, so it no longer redraws. Tested: unit tests for the state machine, e2e deferring scenarios (desktop and iPhone), and a CDP real-touch harness at 6x CPU slowdown: tracking within one 6px step, longest frame while following 33ms, vertical scroll leaves the row still, deferred row does not move.
