---
id: sl-0h5h
status: closed
deps: []
links: []
created: 2026-10-21T14:56:19Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-smlr
---
# Per-app session cookie names in the framework (apps on one host must not share a cookie)


## Notes

**2026-10-22T00:53:40Z**

The framework reads the session cookie name from a SessionCookie service each app provides (habits: habits_session, unchanged, so nobody is signed out). A cookie for another app's name is ignored (tested).
