---
id: sl-ko87
status: closed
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

**2026-10-25T19:09:23Z**

Reproduced 2026-10-25 (~/tmp/investigations/sl-ko87/repro.ts against the habits e2e stack, WebKit iPhone 15): one crash log per reload. Not FlushTelemetry (made quiet, still crashed). A crash.report hook shows message None: the crash comes from FoldKit's own init or render path (runtime.js crashWith(initRenderExit.cause, None) or renderer.js:294), not a command. Fix belongs in FoldKit: crashWith should treat an interrupt-only cause as quiet. Options: upstream fix, or a bun patchedDependencies patch of foldkit 0.168.0 until then.

**2026-10-25T19:10:52Z**

Fixed with a Bun patch of foldkit 0.168.0 (patches/foldkit@0.168.0.patch, patchedDependencies in package.json): crashWith returns quietly when the cause is interrupt-only, so a page torn down mid-render doesn't report a crash, and real defects still do. Repro: 1 crash log per WebKit reload before, 0 after in WebKit and Chromium. Worth sending upstream to FoldKit; drop the patch when a release has it.
