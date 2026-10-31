---
id: bud-0hku
status: closed
deps: [bud-ar64, bud-lfni]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Rename and hide a category

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: The new name shows everywhere; hidden, it leaves the budget and shows again from hidden categories. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T02:03:46Z**

Proof. (1) budget:check green, 100% in every suite. New action SetCategoryHidden (contract, handler, RPC and MCP tool, Configuration.setCategoryHidden recording v1.CategoryHidden or v1.CategoryShown); handler test hides, lists and shows again and refuses an unknown category; trace test: SetCategoryHidden > transaction > Configuration.setCategoryHidden > requireCategory + ConfigurationRepo.record, then LiveStore.commit. Pure: shownGroups and hiddenCategories (Budget.shown now reuses shownGroups). Page and app tests: Hide closes the popover and unselects; the hidden list toggles and Show sends it back; Rename and SetHidden send RenameCategory and SetCategoryHidden (rename was built in the UI but not connected). Stories: 'hiding a category and showing it again' and 'hidden categories open', sheets read. (2) e2e 40 passed on desktop and iphone, including 'Renaming a category shows the new name everywhere' (budget row, register row, after reload; server stores v1.CategoryRenamed) and 'Hiding a category and showing it again' (leaves the budget, listed under Hidden categories, Ready to Assign unchanged at $700.00, v1.CategoryHidden then v1.CategoryShown, back with its $300.00). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-0hku/{desktop,phone}-{1-renaming,2-hidden}.png. Found and fixed from them: the rename popover was clipped by the category cell (overflow hidden), so only the top of the name field showed; the cell now lets it overflow while renaming. Reviews: effect-review scan had no hits in changed lines; clarity pass merged screen/screenOf, renamed hiding to withCategoryHidden and named the Hideable shape. Not covered: hiding a whole group (no screen for it yet).
