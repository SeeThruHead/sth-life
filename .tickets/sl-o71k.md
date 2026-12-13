---
id: sl-o71k
status: closed
deps: []
links: []
created: 2026-12-13T02:13:35Z
type: feature
priority: 2
assignee: Shane Keulen
tags: [bug-report]
---
# Build id stamped into every app's bundle

CI passes the commit into each app's Vite build as a define (import.meta.env.STH_LIFE_COMMIT, from the suite image's STH_LIFE_COMMIT build arg); the framework reads the build id at run time as the commit plus the hashed entry file name the page loaded. The crash span and the live browser traces carry it, so every app reads it the same way. Step 1 of the bug report brief (answer 3).

## Acceptance Criteria

BuildId module in packages/framework with tests; the three suite apps stamp it; the Dockerfile and publish pass the commit; crash span and Telemetry resource carry it.


## Notes

**2026-12-13T02:30:55Z**

Fixed a regression: the define compiled the commit into every chunk, workers included, so the hashed entry changed on every commit even with no client change, AppVersion offered an update after every deploy and browser caches reset. The commit now goes into index.html as <meta name="sth-life-commit"> through the stampCommit Vite plugin (BuildId.ts) and Build.current() reads it from the document; viteDefine is gone. Two habits builds with different STH_LIFE_COMMIT values gave the same 26 asset files byte for byte, and only the meta in index.html differed.
