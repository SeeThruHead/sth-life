---
id: hab-cipv
status: open
deps: []
links: []
created: 2026-10-25T22:07:27Z
type: bug
priority: 2
assignee: Shane Keulen
parent: hab-my7h
---
# Overview trend chart with no values logs SVG path errors


## Notes

**2026-10-25T22:07:27Z**

life-qa: TrendChart built 'M' and 'M L100,100 L0,100 Z' with no values; the browser rejects both. Fix: draw no paths when there are no values. Story adds an empty TrendChart; no console errors.
