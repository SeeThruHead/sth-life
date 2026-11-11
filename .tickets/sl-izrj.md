---
id: sl-izrj
status: closed
deps: []
links: []
created: 2026-11-11T07:26:16Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Habits e2e depends on the wall clock around the 2 a.m. day cutoff: run e2e on a fixed clock, and fix the app if it misbehaves at the cutoff

On STHDEV at about 02:30 local time (2026-11-11), habits e2e failed 6 to 12 scenarios on untouched origin/main: counts and logs not surviving a reload, a changed setting not showing, a group not starting (desktop Chrome and iPhone WebKit). The same scenarios passed in CI's nightly the same night. The failures cluster on 'today' state, and the app's day starts at the 2 a.m. cutoff, so the scenarios likely straddle the day boundary. Tests should pin the clock (TimeTravel or a fixed Clock in the e2e stack) so they never depend on when they run. Then run them at a time inside the cutoff window on purpose: if the app itself loses or misplaces today's taps at the cutoff, that is a real bug to fix. Failure contexts: apps/habits/test-results in ~/.herdr/worktrees/sth-life/sk-e2e-baseline.

