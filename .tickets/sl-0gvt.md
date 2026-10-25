---
id: sl-0gvt
status: in_progress
deps: [sl-hkqj, sl-hj45]
links: []
created: 2026-10-24T14:44:51Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-fn6y
---
# Framework step 2: identity domain (users, sessions, OIDC, passwords, API tokens) and account feature move into the framework; habits' reminder schedules move to its notifications domain; preferences become a mechanism each app declares its own schema with


## Notes

**2026-10-25T16:36:42Z**

Plan (life-architect, 2026-10-25). Data stays in each app's own database: identity_* tables keep their names, and each app keeps its own users and sign-in (Shane: separate apps, each with its own identity). Code moves to packages/framework/src/identity (Account, ApiToken, Preferences, Secrets, Passwords, IdentityRepo, Identity, migrations) and the account feature to packages/framework/src/account. Preferences: the framework owns the core set (time zone, day cutoff hour, appearance, hideFromAgents); a new user's defaults are a Context.Reference an app overrides (habits: cutoff 2). An app with more settings (habits: away, awayShare, reminders) declares its own service key and schema, and a framework layer stores them in the same settings JSON column. Writes go through json_set, so each side keeps the other's keys. Migration 2026102801_framework_identity creates the tables only where missing (new apps such as bank-feed) and adds day_cutoff_hour DEFAULT 0 where it isn't there (wish-farm, budget). Order: A framework module with its own tests; B wish-farm moves; C budget moves (with life-dev); D habits moves, and its reminder schedules and reminders-changed topic go to its notifications domain.

**2026-10-25T17:11:18Z**

Verified on a copy of production's wish-farm database (2026-10-25): booting wish-farm on it ran 2026102801_framework_identity, which added day_cutoff_hour = 0; the user, both sessions and the settings are intact.

**2026-10-25T17:24:54Z**

Habits moved (step D): its own settings (away, awayShare, reminders) live in domains/settings, stored by the framework's AppSettings beside the core preferences; reminder schedules and the reminders-changed topic (stored name kept: identity.reminders-changed) moved with them; new people's day ends at 2 a.m. via NewUserPreferences. Booted on a copy of production's habits database: 2026102801 is a no-op there and the settings row reads unchanged.
