---
id: bud-1m9v
status: closed
deps: [bud-hlq4]
links: []
created: 2026-10-31T20:40:37Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-biia
---
# Leader keys, tmux style: Ctrl+A then a sequence, from anywhere in the app

Shane: Ctrl+A N is a new transaction no matter where you are; Ctrl+A N W goes to net worth. After the leader a small hint lists what each next key does (which-key style), Escape cancels, an unknown key cancels. Sequences can't be prefixes of each other (N can't be both new transaction and the start of NW), so the defaults use G for go: Ctrl+A N new transaction, Ctrl+A G B budget, G A all accounts, G W net worth, G R reports, G S settings, Ctrl+A U undo... Shane decides the final letters; all of it is rebindable through the keymap. The leader itself is configurable too.

## Acceptance Criteria

Logic tests for the sequence matcher (prefix, timeout, cancel); story for the hint; e2e: Ctrl+A N from the reports opens a new transaction in the register.


## Notes

**2026-10-31T21:20:49Z**

Built with the keymap: Ctrl+A then N (new transaction) or G and a letter (B budget, A all accounts, R reports, W net worth, P spending, I income vs expense, S settings); a hint lists the next keys; Escape or an unknown key cancels. Letters are Shane's to change in Settings.
