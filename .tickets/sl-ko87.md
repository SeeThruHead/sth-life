---
id: sl-ko87
status: open
deps: []
links: []
created: 2026-10-25T18:33:50Z
type: bug
priority: 2
assignee: Shane Keulen
---
# WebKit only: every reload or navigation away from a signed-in page logs '[foldkit] Application crash: Error: All fibers interrupted without error' (habits and wish-farm); the next page renders fine

From life-qa (~/tmp/investigations/qa-habits-wish-farm/report.md, F1; repro reload.ts: sign in, reload). Chromium is clean. Looks like the runtime reporting its own teardown on unload as a crash. Find where the program is started in each app's client main and whether FoldKit's runtime treats an interrupt-only exit as a crash; an unload should end quietly, a real defect should still be reported.


## Notes

**2026-10-25T18:34:46Z**

Lead (not yet reproduced): FoldKit 0.168 forks each command in its runtime scope with catchCause(crashWith) (dist/runtime/runtime.js:253) and does not skip interrupt-only causes; renderCrashView logs '[foldkit] Application crash'. Both apps send Message.Hidden on pagehide, which starts a command as the page unloads. If WebKit interrupts that fiber during teardown, the interruption is reported as a crash. Next: run ~/tmp/investigations/qa-habits-wish-farm/reload.ts with WebKit, see which command is in flight, then either let that command finish (sendBeacon or keepalive work that does not need to complete) or make an interrupt-only exit end quietly (a small bun patch for FoldKit, or upstream), keeping real defects reported.
