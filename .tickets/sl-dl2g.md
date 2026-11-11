---
id: sl-dl2g
status: closed
deps: []
links: []
created: 2026-11-11T09:00:09Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Budget on Safari can lose an edit when the page reloads right after Save

Two gaps: Save closed the editor before the change was committed, and a commit returned before LiveStore's leader (which writes to OPFS with a sync on each commit) had confirmed it. Every commit now waits for the leader's confirmation (up to 5 seconds), and Budget's editors (the register, quick entry, and the budget page's assign, move, cover, add and rename editors and the target editor) stay open showing Saving… until the save lands, staying open with what was typed when it fails. A beforeunload guard holds the page while a save is on the way, for desktop browsers.

Shane chose this (option A) over leaving it and making the tests wait. Measured on the iPhone WebKit project, 20 runs each with no retries, of the split reload scenario: 14 of 20 lost the edit before, 0 of 20 after.
