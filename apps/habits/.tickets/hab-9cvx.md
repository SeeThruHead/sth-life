---
id: hab-9cvx
status: closed
deps: []
links: []
created: 2026-10-26T21:14:03Z
type: bug
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# Swiping a habit to put it off feels like a swipe: the row follows the finger over a dull red Defer strip

Shane: the defer swipe was half-done. The row has to slide under the finger, show a dull red strip, and the deferred row should be a dull red, not pale.


## Notes

**2026-10-26T21:14:03Z**

Row is a shell holding a dull red Defer strip under a face that follows the finger (translateX from the press's sideways offset, no transition while dragging, a 220ms spring back after). The label firms up once the drag passes the 60px commit threshold. The deferred row is the same brick with light text. touch-action pan-y on the row so a horizontal drag reaches the app while vertical still scrolls. Checked with mouse and a real CDP touch swipe in iPhone emulation; full e2e 62/62.
