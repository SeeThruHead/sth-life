---
id: bud-hlq4
status: in_progress
deps: []
links: []
created: 2026-10-31T20:40:37Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-biia
---
# Keymap: one table of every command and its keys, configurable in Settings

Shane: make them configurable. Every action the keyboard can do is a named command (new transaction, go to net worth, undo, focus the sidebar...). Defaults live in one table; a person's own bindings are saved with their preferences, so they follow them to every device. Settings lists each command with its keys, lets a key be recorded or cleared, warns when two commands share a key, and resets to the defaults. Lives in the framework (packages/framework) with budget's commands registered by budget.

## Acceptance Criteria

Logic tests for matching, conflicts and overrides; story for the Settings list; e2e: rebind a key, reload, the new key works and the old one doesn't.

