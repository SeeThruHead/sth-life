---
id: sl-0ji6
status: closed
deps: []
links: []
created: 2026-12-11T18:48:34Z
type: bug
priority: 3
assignee: Shane Keulen
tags: [tear, workflows, rewards]
---
# Two overlapping workflow ticks drive the same run, so a reward week holds twice

Found by the tear model apps/rewards/test/tear/rewardWeekTimeTravel.tear.ts (real rewardWeek workflow, Workflows engine, WorkflowRepo and Rewards on SQLite; Wish Farm faked through test/support.ts's fakePeers; tear choosing fiber order).

What goes wrong: Workflows.drive takes no lock on the run. When two resumeDue calls overlap, both pick the same due run, both find no recorded "hold" step, and both call Wish Farm's hold before either records it. The same goes for the "settle" step.

When it can happen: the worker repeats resumeDue serially, so in production the overlap needs a second caller. Time travel provides one: Workflows.worker registers resumeDue with afterTravel, and TimeTravel.afterEach runs it on each travel, alongside the worker's own repeat. Workflows.start and Workflows.signal also drive runs inline and would race the worker the same way, though rewards uses begin and deliver today.

User-visible effect: Wish Farm's hold is keyed by holdId (the run id) and its YNAB writes go through command ids, so the second hold is probably absorbed downstream (from reading holds.ts, not tested). The workflow engine itself gives no at-most-once guarantee per step.

Interleaving: begin the run, then two resumeDue in the same round; tear's random schedule interleaves the two drives so both pass the step lookup before either recordStep.

Replay (from apps/rewards):
  bunx tear test test/tear/rewardWeekTimeTravel.tear.ts --test rewards-week-overlapping-ticks --replay tpbt1_VFBCVAEBsxiADk5zZUMEAAADAAAAAQACAAAAAwAAAAEAAgAAAAMAAAACAQIAAAMAQAEDAAAAAgECAAEDAAELcnVudGltZTphcHABCwEMAgIyMgIyM24dFQw
Reproduces with --twice.


## Notes

**2026-12-11** Fixed by construction: `Workflows` drives each run through one driver at a time. `drive` claims the run id in the instance's set of runs being driven and releases it when done; a second caller that finds the run claimed does nothing, since the claimant settles it. Covers `resumeDue`, `start` and `signal` alike. Proof: `Workflow.test.ts` "two ticks that overlap drive a run once, so a step runs once" (held twice before the fix), the recorded replay now passes, and the overlapping-ticks model passed 500 random runs. The claim is per process, which matches how each app runs one `Workflows` over its own database; a second process on the same database would need a lease in the runs table.
