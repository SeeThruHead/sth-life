---
id: sl-mjvw
status: closed
deps: []
links: []
created: 2026-11-01T06:11:43Z
type: bug
priority: 2
assignee: Shane Keulen
---
# A front-end crash is reported to telemetry with its stack and quietly reloads once, instead of FoldKit's developer crash screen

Habits crashed after Pocket ID sign-in and showed FoldKit's 'Application Crash' screen, flashing as it was reloaded, and nothing reached telemetry. Every app now reports a Crash span (error, stack, the message being handled, the address) through its /otel relay, reloads once, and after a second crash within 30 s shows a calm 'Something went wrong' with a Reload button.

