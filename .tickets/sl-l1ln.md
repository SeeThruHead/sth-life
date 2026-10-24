---
id: sl-l1ln
status: closed
deps: []
links: []
created: 2026-10-24T16:35:06Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-uiog
---
# Habits backup format v2: add the account (display name, Pocket ID identity, username), API tokens (name and hash) and push devices, so a lost database restores fully; sessions and the server's push signing key stay out; v1 files keep restoring through the upgrade

Shane 2026-10-24: identity and notifications were a gap in v1. Open: whether the password hash and token hashes go in the file (it becomes sensitive).


## Notes

**2026-10-24T16:37:05Z**

2026-10-24 Shane: superseded. Two separate features in every app's Settings: Export my data (the person's own content, no secrets; what sl-gxg4 built) and Back up database (the whole app incl. users, password hashes, tokens, sessions, push devices, server keys; restores into an empty install). See the new ticket.
