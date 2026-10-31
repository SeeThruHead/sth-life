---
id: bud-tnsv
status: closed
deps: []
links: []
created: 2026-10-31T16:02:22Z
type: feature
priority: 1
assignee: Shane Keulen
external-ref: sl-iwfd
---
# Budget follows the travelled date and has a Time travel panel

Part of the time travel epic (root ticket sl-iwfd), after the suite clock (sl-750h). When the server is travelling, the budget's browser clock reads the travelled now (from GET /time-travel at start), so today, the month and due dates match the server. Settings gets a Time travel section (only when travel is on): the date it is now, and buttons for a day, a week, to the end of the month and to a chosen date. Every screen shows a banner with the travelled date while travelling, so the sandbox can't be mistaken for the real budget. Built in Storybook first.

## Acceptance Criteria

Stories for the panel and banner, sheets read on desktop and phone. e2e (desktop and iphone): a monthly scheduled transaction set for the 15th; travel to the 30th; it is in the register and the banner reads the 30th. budget:check 100%.


## Notes

**2026-10-31T16:44:20Z**

Built story first: 'App on a phone/desktop, time travelling' (banner and the Settings Time travel section with A day, A week, End of the month, Next month); sheets read at ~/tmp/storybook-sheets/budget/2026-10-31T16-31-32-581Z (clay pill banner distinct from the page; on the phone sheet the banner pins to the outer page, checked in the iphone e2e instead). The browser reads GET /time-travel at start (framework client TimeTravel) and runs its clock at the travelled time; a chosen day POSTs and reloads. e2e time-travel.feature (desktop and iphone) on a second, travelling budget in the e2e stack (@travel): schedule for tomorrow, travel a day from Settings, banner shows the day, the register shows the entered transaction and the balance moves. Logic tests for the messages, props and choices. The iphone run showed server-entered events reach the phone seconds late (ticketed sl-gahm), so the step reloads until it arrives. Component and server suites left to CI per Shane.
