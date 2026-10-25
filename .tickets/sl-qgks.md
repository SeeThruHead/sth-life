---
id: sl-qgks
status: closed
deps: []
links: []
created: 2026-10-25T17:28:06Z
type: bug
priority: 2
assignee: Shane Keulen
---
# AGENTS.md says host runs feed the shared moon cache, but a plain host run has no MOON_CACHE_TOKEN, so only scripts/ci/local's Dagger check or a host run with the token exported uploads

From retro-architect via lead, 2026-10-25. Confirmed here: a host pre-commit run logs 'Auth token MOON_CACHE_TOKEN does not exist, unable to authorize for remote storage'.

