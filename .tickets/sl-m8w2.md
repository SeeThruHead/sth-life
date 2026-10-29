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


## Notes

**2026-10-29T07:07:59Z**

The cap did not stop the kills. The cause was packages/lint/typeOnly.test.ts calling path.toString() on a babel NodePath: type-aware lint resolved it across every node type and took tsgolint to 2.5 GB locally (3.4 GB on boat). Labelling findings with their source slice brings the package's lint to 0.41 GB.

**2026-10-29T07:54:59Z**

Headroom for the 8 GB boat box (about 2-3 GB free per job): GOMEMLIMIT=1800MiB in the Dagger check, package lint tasks share a type-aware-lint mutex so they never run together, and Playwright's browser download waits 2 minutes instead of 30 s.
