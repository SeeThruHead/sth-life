---
id: bud-wtkt
status: closed
deps: [bud-ar64, bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Split a transaction across categories

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: A split's lines must add up (the form says so if not); each category gets its line. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T04:58:30Z**

Proof. (1) budget:check green, 100% in every suite. A split is chosen from the category list ('Split'), starts two lines (the first holding the amount), and each line has its own category, memo and amount; 'Remaining' shows what is left. Lines that don't add up are refused ('The split lines must add up to the transaction's amount'), as is a line with no category. The saved split carries its lines as shares (category, memo, amount) in the transaction's assignment, and the register shows them under the row. Desktop: the split lines sit on the register's own columns, under the category, memo, outflow and inflow of the transaction. Phone (from Shane's YNAB screenshots, drawn with our editor's own fields and buttons): choosing Split opens a full-screen Split Transaction page (lines, Add line, Remaining, Cancel and Done), Done returns to the editor showing the split as chips with Edit split, and a saved split shows its categories as chips under the payee, wrapping onto more lines. Stories: Splitting a transaction, on the phone, and money in then stopping on the phone. (2) e2e 68 passed on desktop and iphone, including 'A split's lines must add up, then each category gets its line' and 'A saved split can be changed, and keeps its lines after a reload'. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-wtkt/{desktop,phone}-{1-unbalanced,2-done,3-saved,4-editing-saved}.png.
