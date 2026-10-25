---
id: sl-drpo
status: closed
deps: []
links: []
created: 2026-10-23T00:44:53Z
type: feature
priority: 2
assignee: Shane Keulen
---
# One way to build forms across the apps: field state from FoldKit, rules and messages from the domain's Effect Schema

Today each form keeps a single error string and repeats the domain rule in a hand-written message (habits savedCategory says 'up to 80 characters' while catalogue/Name.ts holds the rule). Build packages/form: field state is FoldKit's FieldValidation.Field, a field validates by decoding its domain schema, messages come from the schema's check annotations, submit decodes every field. Pilot on habits' category editor, add a TextField control that takes the field state, a lint boundary that keeps apps off FoldKit's hand-written Rules, and document the pattern in the root AGENTS.md.


## Notes

**2026-10-23T01:06:51Z**

Pilot: packages/framework/src/Form.ts, category editor migrated, TextField control, Storybook Forms stories, house/boundaries keeps client code off foldkit/fieldValidation. Rollout to the other habits forms follows under this ticket.

**2026-10-23T01:17:11Z**

Habits rollout done: category editor, habit editor, password page, settings token. Budget's React forms (copied components) are next; they need a React TextField over the same Form core.

**2026-10-25T16:32:50Z**

Verified 2026-10-25: Form (packages/framework/src/Form.ts) is the one way forms are built in habits, wish-farm and the new budget; house/boundaries keeps client code off foldkit/fieldValidation; the pattern is in the root AGENTS.md (Forms). Budget's React forms are out of scope: that app is now budget-legacy, a reference that isn't edited.
