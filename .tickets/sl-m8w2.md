---
id: sl-m8w2
status: closed
deps: []
links: []
created: 2026-10-29T06:49:49Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Nightly budget check OOM-kills tsgolint on the boat box

moon ran budget's type-aware lint alongside its test suites inside one Dagger check; tsgolint reached 3.4 GB RSS and the kernel killed it. The Dagger check caps moon at 2 tasks at once.

