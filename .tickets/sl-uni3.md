---
id: sl-uni3
status: closed
deps: []
links: []
created: 2026-10-24T16:37:05Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-uiog
---
# Back up database: every sth-life app's Settings offers a whole-app backup (all users, password hashes, API tokens, sessions, push devices, server keys, everyone's data) in a versioned public format, and an empty install offers restoring one; built once in the framework

Shane 2026-10-24: separate from Export my data. Open: only the owner (first account) may back up; restore offered on the sign-in screen of an install with no users.


## Notes

**2026-10-24T17:02:47Z**

2026-10-24 Shane: what he means is a router-style backup: 'Back up now' saves one big versioned JSON file of the whole app (all users, password hashes, tokens, everyone's data), and 'Restore' loads it later. Not a raw SQLite copy. Only an admin may do it; how the admin is decided is open (proposal: a Pocket ID group in the token's groups claim, e.g. sth-life-admins).

**2026-10-24T17:03:48Z**

2026-10-24 Shane decided: the admin is named in each app's deploy config (no Pocket ID groups). Use the Pocket ID subject, not the app's user id: the subject is the same in every app and survives a restore, the internal id does not. Env e.g. ADMIN_SUBJECT (platform config, read once at start). Admin section in Settings shows Back up now / Restore only to that subject. Restore on an empty install: admin signs in (account is provisioned), Settings offers Restore, which replaces every user including the just-made one.

**2026-10-24T17:19:45Z**

2026-10-24 Shane: identity is per app (no shared user registry, Pocket ID is the SSO); admin named per app in its deploy config. Named by login (Pocket ID subject or username), see docs/plan.md.

**2026-10-24T17:40:26Z**

2026-10-24 built on branch sk/admin-backup (not pushed): framework Snapshot/Admins/AdminBackup + client section, platform restart after restore, habits and wish-farm Settings Admin sections. Verified end to end against the suite: admin recognised, non-admin refused, restore removes rows made after the backup, app restarts, admin stays signed in.
