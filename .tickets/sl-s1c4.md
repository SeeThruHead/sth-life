---
id: sl-s1c4
status: closed
deps: []
links: []
created: 2026-12-13T02:13:35Z
type: feature
priority: 2
assignee: Shane Keulen
tags: [bug-report]
---
# Redaction core: allow-list redactor driven by Schema annotations

New package packages/bug-report/core (@sth-life/bug-report-core): a pure, headless redactor that walks an encoded value through its Schema's AST. A leaf passes only when annotated public (or is a literal fixed by its schema); every other leaf becomes a consistent fake keyed by a per-report HMAC key that never leaves the device: text by length band, amounts keeping sign and size, ids as keyed-hash UUIDs, secrets dropped. Step 2 of the bug report brief (Q8).

## Acceptance Criteria

Property tests over generated schemas and values plant unique markers in every non-public leaf and find none in the output; redaction is consistent within one report key; the package is wired into moon, vitest, lint and upstream groups; bun run moon run bug-report-core:check passes.

