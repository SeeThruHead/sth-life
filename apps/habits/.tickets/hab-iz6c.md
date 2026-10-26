---
id: hab-iz6c
status: closed
deps: []
links: []
created: 2026-10-26T16:14:01Z
type: feature
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# Deferring a grouped habit hands today to the group's next habit, and a refusal says why

Shane on hab-8gel in production: Gym (Workouts group with Peloton and 20 pushups, group rest 1) was refused with 'no day left' on a Monday because the group's three slots filled the week. Wants: defer Gym -> pushups today, defer again -> Peloton, then back to Gym. Also: don't name the day it moved to; a refusal must say why.


## Notes

**2026-10-26T16:14:01Z**

Plan.rotate hands a deferred group day to the group habit not yet holding it with the soonest later session (trading days) or with none this week (taking the day; the deferred one moves to a free day or drops for the week). Summary.deferring returns Defer, Cycle (every other group habit already put off today: their deferrals are taken back, so the first-planned habit holds today again) or Blocked with a reason. CantDefer carries the reason; Refused shows it without the reload that cleared the notice. Property test over random groups and deferrals caught a group re-placement that kept only a habit's own rest days; it now keeps the larger of its own and the group's.
