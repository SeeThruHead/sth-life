# MealOps — Design

## Product statement

A self-hosted, agent-driven **meal planner and pantry system** for a household (1 person today,
designed for N). The user opens the app and follows it: what to thaw, prep, order, buy, and cook.
All *thinking* (what to eat, flavor themes, calorie strategy) happens conversationally with the
planning agent (Claude), which reads and writes the app via API. The app is **not** a calorie
tracker, fitness app, or weight-loss dashboard. Macros are metadata on recipes, not a tracking
feature.

The agent keeps **no state outside the app**: calorie/protein targets, food likes/dislikes, flavor
guidance, and planning notes all live in the app ("Planning Guidance") as agent-readable inputs.
The agent reads them at the start of every planning conversation and writes updates back. They
inform plan generation; they are never surfaced as adherence/tracking UI.

## Actors

- **Shane** — cook, eater, shopper. Devices: desktop + phone in kitchen. Wants "brain-dead mode".
- **Claude (planning agent)** — plans weeks, adjusts plans, updates pantry from conversational
  reports ("I bought a brisket off-plan", "I ate Subway"). Interfaces via RPC/API; later via
  skill/CLI/SDK. Not autonomous/cron — always in a conversation Shane starts.
- **Vendors** — Voila (grocery delivery, 1–2 day lead), butcher (walkable, same-day), fishmonger
  (corner, day-of or night-before).

## Event storm (timeline)

### Planning
| Command (actor) | Event | Notes |
|---|---|---|
| DraftWeekPlan (agent) | `WeekPlanDrafted` | agent reads profile prefs + pantry first; must burn down freezer stock |
| ActivateWeekPlan (Shane or agent) | `WeekPlanActivated` | review is conversational; app shows draft vs active |
| AdjustMeal / SwapMeal (agent) | `MealAdjusted` | mid-week reality: lazy night, off-plan purchase, order slip |

### Procurement
| Command | Event | Notes |
|---|---|---|
| (policy) DeriveOrders | `OrderProposed` | per vendor, order-by dates computed from meal dates minus lead time |
| MarkOrderPlaced (Shane) | `OrderPlaced` (+eta) | Shane actually places Voila order himself |
| RecordDelivery (Shane) | `DeliveryArrived` → `StockAdded`* | items flow into pantry; substitutions editable |
| ReportOffPlanPurchase (agent, from convo) | `StockAdded` + optional `MealAdjusted` | "chuck looked good at the butcher" |

### Kitchen
| Command | Event | Notes |
|---|---|---|
| CompletePrep (Shane) | `PrepCompleted` | prep chain: roast → carcass → stock → braise. Dependencies modeled. |
| ButcherWholeChicken (Shane) | `StockTransformed` | 1 whole chicken → breasts/thighs/wings/carcass in stock |
| CookMeal (Shane) | `MealCooked` | cooking IS consumption: atomically decrements pantry by recipe amounts (weighed or estimated). Reheat meals consume nothing — the plan itself is the leftover ledger. No separate eaten-tracking. |

### Pantry
| Command | Event | Notes |
|---|---|---|
| CorrectStock (Shane/agent) | `StockCorrected` | audit reality drift |
| (policy) StapleBelowPar | `StapleRunningLow` | soy sauce etc. auto-joins next Voila proposal |
| (policy) FrozenIngredientPlanned | `ThawTaskCreated` | "move salmon to fridge tonight" appears day before |

### Journal
| Command | Event | Notes |
|---|---|---|
| LogNote (Shane/agent) | `NoteLogged` | freeform: labs, BP, target talk, "ate Subway all week". Agent reads on next planning session. |

## Policies (the automation)

1. **Order derivation**: active plan + pantry state + vendor lead times → proposed orders with
   order-by dates. Voila 1–2 days; fish pinned to day-of/day-before walkable trips; butcher same-day.
2. **Freezer burn-down**: planner must prefer existing stock before adding purchases.
3. **Par levels**: staples (soy, rice, frozen veg) have par quantities; below par → next proposal.
4. **Thaw tasks**: any planned meal using frozen stock generates a thaw task the evening before.
5. **Prep dependencies**: a task can't be "ready" until its upstream task is done (roast before stock).
6. **Order slip**: ETA change flags affected meals for replanning (surfaced to agent/Shane, not auto-fixed).

## Screens (read models)

1. **Today** *(the product)* — cook tonight (recipe steps inline), preps due today (incl. thaw
   tasks for tomorrow), orders to place today, deliveries expected, "buy fish on your walk" nudges.
   Kitchen-friendly: big, checklist-driven.
2. **Calendar** — week view by default, zoomable out to month when planned that far ahead; meals per day, prep chain arrows, order/delivery markers, draft vs active.
3. **Pantry** — fridge / freezer / pantry tabs; quantities in native units; par-level indicators;
   "eat me down" flags.
4. **Recipes** — catalog + full step-by-step detail, servings scaling, macros-per-serving metadata.
5. **Orders** — per vendor: proposed → placed(eta) → arrived; item checklists; substitution edits.
6. **Journal** — freeform notes timeline (labs, BP, reflections), agent-readable.
7. **Settings** — household size, planning guidance (targets, likes/dislikes, free-text), vendor lead times, par levels.

Screen inventory is provisional — some will consolidate once the pure components exist (e.g. Orders may fold into Today + Calendar).

No weight-trend, no adherence dashboards, no login screen (Tailscale-only; auth via forward-auth —
Pocket ID / TinyAuth in front; app trusts identity header, keeps a users table for future multi-user).

## User flows

- **Sunday reset**: open Today → butcher chicken task (→ stock transform) → roast → carcass to stock
  task appears tomorrow → review draft week (conversational with agent beforehand) → place Voila order.
- **Brain-dead Wednesday**: open Today → "thaw braise portion moved to fridge yesterday ✓" → cook
  rigatoni w/ braise (steps inline) → mark cooked → pantry decremented → done.
- **Off-plan honesty**: new chat with agent → "bought a brisket, ate Subway twice" → agent updates
  pantry, swaps two meals, notes journal → app reflects it instantly.
- **Fish habit**: Tuesday Today view shows "walk to fishmonger: 2× salmon fillets (~300g)" the
  evening before Wednesday's salmon night.

## Architecture (unchanged from board, scope corrected)

- `packages/ui` — pure Mantine components + Storybook (+ vitest addon interaction tests). Raid
  ui.mantine.dev for AppShell/layout patterns.
- `packages/domain` — Effect Schema everywhere; branded types (`IngredientId`, `Grams`, `Millilitres`,
  `Count`, `DateISO`, `WeekStart`, `PortionCount`, `LeadTimeDays`…); entities: Household, Member,
  Recipe, Ingredient, StockItem (location: fridge|freezer|pantry), WeekPlan, PlannedMeal, PrepTask,
  VendorOrder, JournalNote. Business rules as pure typed functions.
- `packages/services` — **PlanningService, PlanningGuidanceService (targets+prefs, agent inputs), ProcurementService, PantryService, KitchenService
  (prep chains), RecipeCatalogService, JournalService, HouseholdService**. Typed errors, tested
  against in-memory repos. (AuthN is forward-auth; no AuthService beyond identity resolution.)
- `packages/repos` — interfaces derived from services; in-memory impls for tests.
- `packages/persistence` — Effect SQL query builder on SQLite (Postgres fallback if it fights),
  migrations derived from repos, contract tests shared with in-memory.
- `apps/server` — RPC layer (`effect/unstable/rpc`) exposing services to web containers **and**
  the agent; forward-auth header middleware.
- `apps/web` — thin containers wiring `packages/ui` to the RPC client.
- e2e: Playwright, RTL selector philosophy.
- Deploy: Docker/compose → homelab (Tailscale-only).

## Day-timeline unification (stakeholder direction, 2026-07-19 — design pass for mea-3l1u)

"Cooking a recipe is just a kind of task." The plan day stops being parallel
`meals[]` + `tasks[]` arrays and becomes ONE ordered timeline of day items:

```ts
DayItem = Schema.Union([
  Schema.TaggedStruct("Cook", {
    id: ItemId, date: DateISO, slot: MealSlot,
    recipeId: RecipeId, cookKind: CookKind, portions: PortionCount,
    state: Schema.Union([Planned, Done { on: DateISO }])
  }),
  Schema.TaggedStruct("Prep", {
    id: ItemId, date: DateISO,
    title: NonEmpty, details: optionalKey(String),
    anchor: /* OPEN QUESTION — see below */,
    state: Schema.Union([Open, Done])
  })
])
WeekPlan = { id, weekStart, status, theme, items: Array<DayItem>, orders }
```

- Cooking = completing a Cook item (pantry drain unchanged; reheats drain
  nothing; no-cook Cook items render on the menu footer, never as actions).
- Everything meal-shaped derives by filtering `items` for Cook — strip kcal,
  calendar flags, orders derivation, macros.
- Operations collapse: swap/remove/add/complete become item ops; `day clear`
  loses its meal/task split.

**OPEN QUESTION for Shane (blocks implementation):** what places a Prep item
within the day's order? Options: (a) an optional `anchor: MealSlot` ("before
dinner"), (b) a plain rank/order index the UI sorts by, (c) nothing — date
only, UI appends prep after cooks (status quo behaviour). This is the one
taste call the union bakes in; picking wrong means re-migrating.

**Migration:** stored WeekPlan docs map mechanically — each meal → Cook (state
Planned/Cooked→Planned/Done), each task → Prep (Open/Done). Decode-time
migration in persistence (accept old shape, emit new), one-way, behind a
contract test against a copied dev DB.

**Staged implementation (each stage green before the next):**
1. domain: DayItem union + WeekPlan.items + validators + migration decoder
2. services: planning/kitchen/procurement/forecast over items
3. rpc + cli verbs (item ops replace meal/task ops)
4. web containers + ui VMs (dashboard timeline maps 1:1 already)
5. seeds + e2e + stories sweep
