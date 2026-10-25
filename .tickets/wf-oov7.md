---
id: wf-oov7
status: closed
deps: []
links: []
created: 2026-10-25T05:21:33Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# Settings toggle: agents can't see amounts

A Settings switch under Agents: 'Hide amounts from agents'. When on, every MCP tool answer shows each dollar amount as "hidden": cash, income, expenses, wish costs, saved amounts, targets, the forecast's movements and YNAB previews. Dates, names, order, kinds and progress stay (a wish shows how far along it is as a percent and when it is paid for). The browser and the YNAB sync keep using the real numbers; only what goes out over MCP changes. Amounts an agent sends in ("add a $3,400 Electric board") still work, since the person chose to tell it.

## Design

MCP's structuredContent is checked against each tool's outputSchema (effect/ai McpServer encodes the handler result with the tool's success schema), so a hidden value has to be valid in the advertised schema: money in tool outputs is number or the literal "hidden". Money schemas carry an annotation; the framework widens each tool's success schema from it once at startup and, when the caller's setting is on, Transport.tool replaces annotated values in the result before encoding. The setting is read per call from the signed-in person's preferences, so a token can't bypass it. Copy for Settings and the README: what it hides; that it limits the agent (it can't tell you how much you need or have, only when and in what order); that the agent still knows anything you tell it; and that for full privacy you run a local agent, so nothing leaves your network.

## Acceptance Criteria

A tool test per money-bearing tool shows no amount reaches the MCP output with the toggle on, and the output still matches the advertised outputSchema; browser RPC answers are unchanged; trace for the setting change; README agent section and Settings copy updated.


## Notes

**2026-10-25T05:24:25Z**

Shane 2026-10-25: names go too. Private mode hides amounts and names (wishes, expenses, income, lump sums, YNAB category names). Items show as their position and kind ('Wish 3, a treat, 62% saved, paid for Nov 13'), ids stay so the agent can still act on what it just made. Across sessions it can't tell which wish is the car; the tool descriptions say so, and when asked about something it can't identify it tells the person to turn private mode off or do it in the app. Agents can still add things (they know what they were told in that conversation).

**2026-10-25T05:38:24Z**

Built: framework Private (amount and name annotations, forAgents swaps them in each tool's advertised output so they encode as "hidden" when the request's Private.Hidden is on; Transport.tool runs handlers with it off so stored values stay real); bearer middleware reads AgentPrivacy per request; Wish Farm marks Cents, SignedCents, every name and the forecast's labels and amounts; preference hideFromAgents with a Settings switch. Progress percent is not shown (cost and saved are both hidden); the agent sees order and paid-for days.
