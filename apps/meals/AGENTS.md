# meals

Not built yet. This will be MealOps (`~/code/mealops`, Gitea `sth/mealops`) ported onto the sth-life stack:
LiveStore for its data (its event storm in `docs/design.md` already reads as events: `WeekPlanActivated`,
`MealCooked`, `StockAdded`, `ThawTaskCreated`), the shared kernel and framework packages, Pocket ID login
instead of trusting a forwarded identity header, and its existing React and Mantine UI kept as it is.

Until the port starts, this folder only holds the design. The root `AGENTS.md` has the rules every app follows.
