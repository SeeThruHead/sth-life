---
id: sl-jc1l
status: closed
deps: []
links: []
created: 2026-10-25T16:17:20Z
type: bug
priority: 2
assignee: Shane Keulen
---
# wish-farm's Timeline property tests time out when the Mac is busy: 0.3 to 0.6 s alone, over 7 s with ffmpeg on 5 cores and moon running suites in parallel

Seen 2026-10-25 during bun run moon run suite:check (load average 61 on 10 cores): 'money is conserved' and 'more money never makes a deadline missed' failed with 'Test timed out in 5000ms'. Each runs about 100 cases of pure CPU work, so contention stretches them far past vitest's default. Fix: the property describe block gets a 30 s timeout; the other tests keep the default.

