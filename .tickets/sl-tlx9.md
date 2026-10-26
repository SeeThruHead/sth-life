---
id: sl-tlx9
status: closed
deps: []
links: []
created: 2026-10-26T16:14:01Z
type: feature
priority: 1
assignee: Shane Keulen
---
# An open app takes a new deploy by itself

Shane: after a deploy he had to quit Habits and reopen it to get the new version. AppVersion only checked on resume and only reloaded on hide, so it took a background-return-background-return. Now: coming back reloads straight away when a newer build is served, and while open each app checks every minute and reloads unless a text field has focus. Habits and Wish Farm.

