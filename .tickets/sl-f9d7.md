---
id: sl-f9d7
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# Habits publishes v1.HabitWeekScored when a week closes (Monday 2 a.m., the person's own days)


## Notes

**2026-10-28T23:15:24Z**

packages/habits-contract/Events.ts: v1.HabitWeekScored { person, habitId, habitName, week (the Sunday), score 0..1 }, publisher 'habits', isPerfect = score 1. Habits: progress/WeekScore.ts (lastClosedWeek: the week whose Monday 2 a.m. has passed in the person's own days; weekScore = mean of the day scores the Progress page uses; scoredHabits skips a week with nothing asked); progress_scored_weeks table (2026102903) records each (user, habit, week) once; Progress.firstScore. features/progress/weekScores.ts: hourly at :05 (WEEK_SCORES) and at start-up, for everyone with a sign-in subject, scores the last closed week of each tracked habit and, in one transaction, records it and publishes the event, so a week is published once. Test and e2e servers now provide the Publisher.
