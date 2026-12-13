---
id: sl-eotc
status: open
deps: []
links: []
created: 2026-12-13T02:32:38Z
type: task
priority: 2
assignee: Shane Keulen
---
# Bug report: try the FoldKit replay entry, confirm it works, list the mounts per app

From tooling-platform's agreed contract: /home/sth/tmp/investigations/tooling-platform/plan-bug-replay.md section 4; brief: /home/sth/tmp/investigations/bug-report/brief.html


## Notes

**2026-12-13T02:44:42Z**

Spike done, replay works. Habits started from a JSON Model (decoded with Schema.toCodecJson(Model)) through Runtime.makeElement + Runtime.embed with Flags, no commands, no resources, fed 10 recorded messages through an inbound Port: Model equal and DOM byte-identical (20,550 chars) when fed one message per animation frame; batched feeding keeps the Model equal but the DOM diverges (menu position from PlaceMenu, class order). Mounts cannot be stubbed through resources: Mount.define/defineStream/MountAction carry no service requirements (only Scope), so the replay entry wraps update to apply only messages from the replay port and drop everything else (mount and DOM-event messages); mounts still run their DOM work. Mounts: shared MatchPageToTheme (Themed.ts:28); habits SwipeToDefer and PlaceMenu (pages/today/mounts.ts:78, 112); budget FocusOverlay (app/mounts.ts:5), FocusFirstField (shell/mounts.ts:12), FocusEntryField (entry/mounts.ts:9), FocusInput, FocusFirstControl, KeepOnScreen (budget/mounts.ts:12, 24, 29), FocusEditor, KeepOnScreen (account/mounts.ts:11, 16); wish-farm none of its own. Also needed: container must have an id and is replaced by the first render. Possible live bug seen: PlaceMenu does not rerun when the desk menu moves to another habit without closing. Write-up: ~/tmp/investigations/bug-report/replay-spike.html; spike code in ~/tmp/investigations/bug-report/spike/.
