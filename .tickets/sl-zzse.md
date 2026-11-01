---
id: sl-zzse
status: closed
deps: []
links: []
created: 2026-11-01T15:19:43Z
type: bug
priority: 2
assignee: Shane Keulen
---
# An app takes a new version only while it is hidden, so opening it after a deploy never flashes a reload

Habits and Wish Farm checked for a new build when brought back and reloaded in front of the person. Budget already only noted the update and reloaded when the page went hidden; all three now do that, and AppVersion loses refresh.

