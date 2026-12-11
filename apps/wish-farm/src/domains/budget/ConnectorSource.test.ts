import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Ref } from "effect"
import { YnabClient, YnabError } from "@sth-life/ynab/YnabClient.ts"
import type { Category, CategoryGroup, ScheduledTransaction, Transaction } from "@sth-life/ynab/YnabClient.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { BudgetSource } from "./Budget.ts"
import { ConnectorSource } from "./ConnectorSource.ts"
import { BudgetApi, BudgetRefused } from "@sth-life/budget-contract/Budget.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { BunCrypto } from "@effect/platform-bun"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import { Person } from "@sth-life/framework/Internal.ts"

const category = (id: string, name: string, goal: Partial<Category> = {}): Category => ({
  id,
  category_group_id: "g",
  name,
  hidden: false,
  deleted: false,
  budgeted: 0,
  balance: 0,
  goal_type: null,
  goal_target: null,
  goal_cadence: null,
  goal_cadence_frequency: null,
  goal_day: null,
  goal_target_month: null,
  ...goal
})

const group = (name: string, categories: ReadonlyArray<Category>, hidden = false): CategoryGroup => ({
  id: name,
  name,
  hidden,
  deleted: false,
  categories
})

const groups: ReadonlyArray<CategoryGroup> = [
  group("Monthly Bills", [
    category("c-rent", "🏠 Housing", {
      goal_type: "NEED",
      goal_target: 1149140,
      goal_cadence: 1,
      goal_cadence_frequency: 1
    }),
    category("c-car", "Car Loan Payment - 1st", {
      goal_type: "DEBT",
      goal_target: 451780,
      goal_cadence: 1,
      goal_day: 1
    }),
    category("c-coffee", "Coffee", {
      goal_type: "NEED",
      goal_target: 10000,
      goal_cadence: 2,
      goal_cadence_frequency: 1
    }),
    category("c-hidden", "Hidden", { goal_type: "NEED", goal_target: 1000, goal_cadence: 1, hidden: true }),
    category("c-balance", "Puppy care", { goal_type: "TB", goal_target: 2000000 }),
    category("c-blank", "Blank target", { goal_type: "NEED", goal_cadence: 1, goal_target_month: "2026-11-07" }),
    category("c-blank-date", "Blank dated target", { goal_type: "NEED", goal_target_month: "2026-12-31" })
  ]),
  group("Yearly Bills", [
    category("c-musicapp", "Music app - Dec 1st", {
      goal_type: "NEED",
      goal_target: 1000000,
      goal_cadence: 13,
      goal_cadence_frequency: 1,
      goal_target_date: "2026-12-01"
    }),
    category("c-tax", "Annual fees", {
      goal_type: "NEED",
      goal_target: 400000,
      goal_cadence: 0,
      goal_target_month: "2026-11-30"
    }),
    category("c-odd", "Every other month", {
      goal_type: "NEED",
      goal_target: 5000,
      goal_cadence: 1,
      goal_cadence_frequency: 2,
      goal_target_month: "2026-12-01"
    }),
    category("c-yearly", "Yearly, no date", { goal_type: "NEED", goal_target: 120000, goal_cadence: 13 })
  ]),
  group("Wish Farm", [
    category("c-tablet", "Tablet", {
      goal_type: "NEED",
      goal_target: 2203100,
      goal_target_month: "2026-11-13",
      balance: 1200000
    }),
    category("c-kayak", "kayak - 1200", { goal_target: 0, balance: -50000 }),
    category("c-steam", "Drone", { goal_type: "TB", goal_target: 500000 }),
    category("c-gone", "Gone", { hidden: true })
  ]),
  group("Wish List", [category("c-hobby gear", "Hobby gear - 4000")]),
  group("Wishes Funded", [category("c-rode", "Mic arm")]),
  group("Wishes someday", [category("c-someday", "Someday")]),
  group("Old", [category("c-old", "Old", { goal_type: "NEED", goal_target: 1, goal_cadence: 1 })], true),
  group("Internal Master Category", [category("c-inflow", "Inflow: Ready to Assign")])
]

const scheduled = (id: string, amount: number, extra: Partial<ScheduledTransaction> = {}): ScheduledTransaction => ({
  id,
  date_first: "2026-01-01",
  date_next: "2026-10-30",
  frequency: "monthly",
  amount,
  memo: null,
  account_id: "a1",
  payee_name: null,
  category_id: null,
  category_name: null,
  deleted: false,
  ...extra
})

const spent = (id: string, amount: number, memo: string | null, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  date: "2026-10-20",
  amount,
  memo,
  account_id: "a-cash",
  payee_name: "Shop",
  category_id: "c-fun",
  transfer_account_id: null,
  deleted: false,
  subtransactions: [],
  ...extra
})

const spending: ReadonlyArray<Transaction> = [
  spent("t-ipad", -1299990, "#wf ipad"),
  spent("t-lunch", -12000, "Lunch"),
  spent("t-cash", -2000, null),
  spent("t-split", -60000, "#wf glasses", {
    category_id: null,
    subtransactions: [
      { id: "s-1", transaction_id: "t-split", amount: -40000, memo: null, category_id: "c-fun", deleted: false },
      { id: "s-2", transaction_id: "t-split", amount: -20000, memo: "#wf mic", category_id: "c-gift", deleted: false },
      { id: "s-3", transaction_id: "t-split", amount: -1000, memo: "#wf gone", category_id: "c-fun", deleted: true }
    ]
  }),
  spent("t-refund", 400000, null, {
    subtransactions: [
      { id: "s-4", transaction_id: "t-refund", amount: 400000, memo: null, category_id: "c-fun", deleted: false }
    ]
  }),
  spent("t-gone", -5000, "#wf ipad", { deleted: true }),
  spent("t-move", -5000, "#wf ipad", { transfer_account_id: "a-savings" })
]

type Funded = ReadonlyArray<{
  readonly month: string
  readonly budgeted: number
  readonly to_be_budgeted: number
  readonly deleted: boolean
}>

const fundedAhead: Funded = [
  { month: "2026-09-01", budgeted: 900000, to_be_budgeted: 0, deleted: false },
  { month: "2026-10-01", budgeted: 1000000, to_be_budgeted: 5260, deleted: false },
  { month: "2026-11-01", budgeted: 200000, to_be_budgeted: 0, deleted: false },
  { month: "2026-12-01", budgeted: 300000, to_be_budgeted: 0, deleted: true },
  { month: "2027-01-01", budgeted: 0, to_be_budgeted: 0, deleted: false }
]

const client = (failing: boolean, funded: Funded = fundedAhead) =>
  Layer.succeed(
    YnabClient,
    YnabClient.of({
      plans: () => Effect.succeed([{ id: "p1", name: "PAYEE", last_modified_on: "2026-10-24T04:04:11Z" }]),
      categories: () =>
        failing ? Effect.fail(new YnabError({ status: 401, detail: "Unauthorized" })) : Effect.succeed(groups),
      accounts: () =>
        Effect.succeed([
          {
            id: "a-cash",
            name: "BANK CHEQUING",
            type: "checking",
            on_budget: true,
            closed: false,
            deleted: false,
            balance: 0,
            transfer_payee_id: "p-cash"
          },
          {
            id: "a-savings",
            name: "BANK SAVINGS",
            type: "otherAsset",
            on_budget: false,
            closed: false,
            deleted: false,
            balance: 0
          },
          { id: "a-old", name: "Old", type: "checking", on_budget: true, closed: true, deleted: false, balance: 0 }
        ]),
      currentMonth: () => Effect.succeed({ month: "2026-10-01", to_be_budgeted: 5260 }),
      months: () => Effect.succeed(funded),
      month: (_token, _plan, month) =>
        Effect.succeed({
          month,
          to_be_budgeted: 0,
          categories: [
            {
              id: "c-tablet",
              name: "Tablet",
              budgeted: month === "2026-09-01" ? 1000000 : 200000,
              activity: month === "2026-09-01" ? 0 : -50000,
              balance: month === "2026-09-01" ? 1300000 : 1450000,
              deleted: false
            }
          ]
        }),
      scheduledTransaction: () => Effect.succeedNone,
      setTarget: () => Effect.void,
      moveCategory: () => Effect.void,
      createScheduled: () => Effect.die("not used"),
      updateScheduled: () => Effect.die("not used"),
      deleteScheduled: () => Effect.void,
      transactions: () => Effect.succeed(spending),
      payees: () => Effect.succeed([]),
      createCategoryGroup: () => Effect.succeed("g"),
      createCategory: () => Effect.succeed("c"),
      setAssigned: () => Effect.void,
      scheduledTransactions: () =>
        Effect.succeed([
          scheduled("s-pay", 7312730, { payee_name: "Income Employer", frequency: "twiceAMonth" }),
          scheduled("s-rent", -1149140, { payee_name: "Rent", category_id: "c-rent", category_name: "🏠 Housing" }),
          scheduled("s-tablet", -2203100, { payee_name: "Apple", category_id: "c-tablet", frequency: "never" }),
          scheduled("s-gone", -100, { deleted: true }),
          scheduled("s-unnamed", -100)
        ])
    })
  )

const refusal = (error: YnabError) => new BudgetRefused({ reason: error.message })

const handlersOver = (ynab: YnabClient["Service"]) =>
  BudgetApi.of({
    Connect: () =>
      ynab.plans("t").pipe(
        Effect.mapBoth({
          onSuccess: (plans) => ({ planName: plans.map((plan) => plan.name).join(", ") }),
          onFailure: refusal
        })
      ),
    Disconnect: () => Effect.void,
    Connection: () => Effect.succeed(null),
    Categories: () => ynab.categories("t", "p").pipe(Effect.mapError(refusal)),
    Accounts: () => ynab.accounts("t", "p").pipe(Effect.mapError(refusal)),
    CurrentMonth: () => ynab.currentMonth("t", "p").pipe(Effect.mapError(refusal)),
    MonthOf: ({ month }) => ynab.month("t", "p", month).pipe(Effect.mapError(refusal)),
    Months: () => ynab.months("t", "p").pipe(Effect.mapError(refusal)),
    Scheduled: () => ynab.scheduledTransactions("t", "p").pipe(Effect.mapError(refusal)),
    Transactions: ({ since }) => ynab.transactions("t", "p", since).pipe(Effect.mapError(refusal)),
    Payees: () => ynab.payees("t", "p").pipe(Effect.mapError(refusal)),
    SetTarget: ({ categoryId, target }) => ynab.setTarget("t", "p", categoryId, target).pipe(Effect.mapError(refusal)),
    MoveCategory: ({ categoryId, groupId }) =>
      ynab.moveCategory("t", "p", categoryId, groupId).pipe(Effect.mapError(refusal)),
    Unschedule: ({ scheduledId }) => ynab.deleteScheduled("t", "p", scheduledId).pipe(Effect.mapError(refusal)),
    EnsureCategory: (asked) => Effect.succeed({ categoryId: `${asked.group}/${asked.name}` }),
    Assign: ({ categoryId, month, change }) =>
      ynab
        .setAssigned("t", "p", month, categoryId, change)
        .pipe(Effect.as({ assigned: change }), Effect.mapError(refusal))
  })

const settings = (peers: string) =>
  ConfigProvider.layer(ConfigProvider.fromUnknown({ SUITE_INTERNAL_KEY: "k", SUITE_PEERS: peers }))

const throughHandler = (handler: (request: Request) => Promise<Response>) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request, url) =>
      Effect.promise(async () => {
        const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null
        const answer = await handler(new Request(url, { method: request.method, headers: request.headers, body }))

        return HttpClientResponse.fromWeb(request, answer)
      })
    )
  )

const person = Person.make("https://id.example/|shane")

const overClient = <E>(ynab: Layer.Layer<YnabClient, E>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const found = yield* YnabClient

      const connector = Internal.serve(BudgetApi, BudgetApi.toLayer(handlersOver(found))).pipe(
        Layer.provide(settings("ynab=http://ynab.test"))
      )

      const { handler, dispose } = HttpRouter.toWebHandler(connector, { disableLogger: true })
      yield* Effect.addFinalizer(() => Effect.promise(dispose))

      return ConnectorSource.pipe(
        Layer.provide([throughHandler(handler), settings("ynab=http://ynab.test"), BunCrypto.layer])
      )
    }).pipe(Effect.provide(ynab))
  )

const sourceWith = (failing: boolean, funded: Funded = fundedAhead) => overClient(client(failing, funded))

describe("the budget connector as a budget source", () => {
  it.effect(
    "lists plans and turns categories, schedules and Ready to Assign of the furthest month with money given, less any overspending not yet covered, into a snapshot with what that month holds in each category",
    () =>
      Effect.gen(function* () {
        const source = yield* BudgetSource
        const snapshot = yield* source.snapshot(person, Day.make("2026-09-15"))
        const today = yield* source.snapshot(person, null)

        const connected = yield* source.connect(person, "token")
        assert.deepStrictEqual(connected, { planName: "PAYEE" })
        yield* source.disconnect(person)
        assert.strictEqual(snapshot.cash, signedDollars(0 - 50))
        assert.deepStrictEqual(snapshot.held, [{ categoryId: "c-tablet", balance: dollars(1450) }])
        assert.deepStrictEqual(
          snapshot.targets.map((target) => [target.name, target.monthly, target.once, target.wish, target.due]),
          [
            ["🏠 Housing", dollars(1149.14), null, false, { _tag: "Monthly", day: 31 }],
            ["Car Loan Payment - 1st", dollars(451.78), null, false, { _tag: "Monthly", day: 1 }],
            ["Coffee", dollars(43.33), null, false, null],
            ["Blank target", dollars(0), null, false, { _tag: "Monthly", day: 7 }],
            ["Blank dated target", dollars(0), { day: Day.make("2026-12-31"), amount: dollars(0) }, false, null],
            ["Music app - Dec 1st", dollars(83.33), null, false, { _tag: "Yearly", month: 12, day: 1 }],
            ["Annual fees", dollars(0), { day: Day.make("2026-11-30"), amount: dollars(400) }, false, null],
            ["Every other month", dollars(2.5), null, false, null],
            ["Yearly, no date", dollars(10), null, false, null],
            ["Tablet", dollars(0), { day: Day.make("2026-11-13"), amount: dollars(2203.1) }, true, null]
          ]
        )
        assert.deepStrictEqual(
          snapshot.categories.map((each) => each.categoryId),
          [
            "c-rent",
            "c-car",
            "c-coffee",
            "c-balance",
            "c-blank",
            "c-blank-date",
            "c-musicapp",
            "c-tax",
            "c-odd",
            "c-yearly"
          ]
        )
        assert.deepStrictEqual(snapshot.lines, [
          {
            lineId: "t-ipad",
            day: Day.make("2026-10-20"),
            spent: signedDollars(1299.99),
            memo: "#wf ipad",
            categoryId: "c-fun"
          },
          {
            lineId: "s-1",
            day: Day.make("2026-10-20"),
            spent: signedDollars(40),
            memo: "#wf glasses",
            categoryId: "c-fun"
          },
          {
            lineId: "s-2",
            day: Day.make("2026-10-20"),
            spent: signedDollars(20),
            memo: "#wf mic",
            categoryId: "c-gift"
          }
        ])
        assert.deepStrictEqual(snapshot.categories[0], {
          categoryId: "c-rent",
          name: "🏠 Housing",
          target: { amount: dollars(1149.14), by: null },
          months: []
        })
        assert.deepStrictEqual(snapshot.wishCategories, [
          {
            categoryId: "c-tablet",
            name: "Tablet",
            group: "farm",
            target: { amount: dollars(2203.1), by: Day.make("2026-11-13") },
            balance: dollars(1200),
            months: [
              { month: Day.make("2026-09-01"), assigned: dollars(1000), heldBefore: dollars(300) },
              { month: Day.make("2026-10-01"), assigned: dollars(200), heldBefore: dollars(1300) }
            ]
          },
          { categoryId: "c-kayak", name: "kayak - 1200", group: "farm", target: null, balance: dollars(0), months: [] },
          {
            categoryId: "c-steam",
            name: "Drone",
            group: "farm",
            target: { amount: dollars(500), by: null },
            balance: dollars(0),
            months: []
          },
          {
            categoryId: "c-hobby gear",
            name: "Hobby gear - 4000",
            group: "list",
            target: null,
            balance: dollars(0),
            months: []
          },
          { categoryId: "c-rode", name: "Mic arm", group: "complete", target: null, balance: dollars(0), months: [] }
        ])
        assert.isTrue(today.wishCategories.every((each) => each.months.length === 0))
        assert.isNotNull(snapshot.completeGroupId)
        assert.deepStrictEqual(snapshot.accounts, [
          { id: "a-cash", name: "BANK CHEQUING", transferPayeeId: "p-cash" },
          { id: "a-savings", name: "BANK SAVINGS", transferPayeeId: null }
        ])
        assert.deepStrictEqual(
          snapshot.schedules.map((each) => [
            each.id,
            each.payee,
            each.amount,
            each.inflow,
            each.categoryName,
            each.wish
          ]),
          [
            ["s-pay", "Income Employer", dollars(7312.73), true, "", false],
            ["s-rent", "Rent", dollars(1149.14), false, "🏠 Housing", false],
            ["s-tablet", "Apple", dollars(2203.1), false, "", true],
            ["s-unnamed", "", dollars(0.1), false, "", false]
          ]
        )
      }).pipe(Effect.provide(sourceWith(false)))
  )

  it.effect(
    "with nothing given to a later month, Ready to Assign and what each category holds come from this month",
    () =>
      Effect.gen(function* () {
        const snapshot = yield* (yield* BudgetSource).snapshot(person, null)

        assert.strictEqual(snapshot.cash, signedDollars(5.26 - 50))
        assert.deepStrictEqual(snapshot.held, [{ categoryId: "c-tablet", balance: dollars(1200) }])
      }).pipe(Effect.provide(sourceWith(false, fundedAhead.slice(0, 2))))
  )

  it.effect("a YNAB refusal is the budget being unavailable", () =>
    Effect.gen(function* () {
      const source = yield* BudgetSource

      assert.strictEqual(
        (yield* Effect.flip(source.snapshot(person, null))).message,
        "The budget can't be reached: YNAB refused the request (401): Unauthorized"
      )
    }).pipe(Effect.provide(sourceWith(true)))
  )
})

const written = (memo: string): ScheduledTransaction => ({
  id: "s1",
  date_first: "2026-10-30",
  date_next: "2026-10-30",
  frequency: "never",
  amount: -2203100,
  memo,
  account_id: "a-cash",
  payee_name: "Tablet",
  category_id: "c-tablet",
  category_name: "Tablet",
  deleted: false
})

const writing = Effect.gen(function* () {
  const calls = yield* Ref.make<ReadonlyArray<string>>([])
  const record = (call: string) => Ref.update(calls, (all) => [...all, call])

  const layer = overClient(
    Layer.succeed(
      YnabClient,
      YnabClient.of({
        plans: () => Effect.succeed([]),
        categories: () => Effect.succeed([]),
        months: () => Effect.succeed([]),
        accounts: () => Effect.succeed([]),
        currentMonth: () => Effect.succeed({ month: "2026-10-01", to_be_budgeted: 0 }),
        month: () => Effect.die("not used"),
        scheduledTransactions: () => Effect.succeed([]),
        transactions: () => Effect.succeed([]),
        payees: () => Effect.succeed([]),
        createCategoryGroup: () => Effect.succeed("g"),
        createCategory: () => Effect.succeed("c"),
        setAssigned: (_token, _plan, month, categoryId, budgeted) =>
          record(`assign ${month} ${categoryId} ${budgeted}`),
        scheduledTransaction: () => Effect.succeedNone,
        setTarget: (_token, _plan, categoryId, target) => record(`target ${categoryId} ${JSON.stringify(target)}`),
        moveCategory: (_token, _plan, categoryId, groupId) => record(`move ${categoryId} to ${groupId}`),
        createScheduled: (_token, _plan, created) =>
          record(`create ${JSON.stringify(created)}`).pipe(Effect.as(written(created.memo))),
        updateScheduled: (_token, _plan, id, moved) =>
          record(`move ${id} ${moved.date}`).pipe(Effect.as(written(moved.memo))),
        deleteScheduled: (_token, _plan, id) =>
          id === "refused" ? Effect.fail(new YnabError({ status: 400, detail: "Bad request" })) : record(`delete ${id}`)
      })
    )
  )

  return { calls, layer }
})

describe("writing the plan to YNAB", () => {
  it.effect(
    "sends each change through the connector, in milliunits, with a command id, and a refusal is the budget being unavailable",
    () =>
      Effect.gen(function* () {
        const { calls, layer } = yield* writing

        const result = yield* Effect.gen(function* () {
          const source = yield* BudgetSource
          yield* source.apply(person, {
            _tag: "SetTarget",
            categoryId: "c-tablet",
            name: "Tablet",
            target: { amount: dollars(2203.1), by: Day.make("2026-10-30") }
          })
          yield* source.apply(person, { _tag: "SetTarget", categoryId: "c-kayak", name: "Kayak", target: null })
          yield* source.apply(person, {
            _tag: "MoveCategory",
            categoryId: "c-landlord",
            groupId: "g-done",
            name: "Landlord"
          })
          yield* source.apply(person, { _tag: "Unschedule", id: "s1", name: "Tablet" })

          yield* source.assign(person, {
            commandId: "c1",
            categoryId: "c-reward",
            month: "2026-11-01",
            change: -250000
          })
          assert.isNull((yield* source.snapshot(person, null)).completeGroupId)

          const ensured = yield* source.ensureCategory(person, {
            commandId: "c2",
            group: "Wish Farm Holds",
            name: "Habit rewards"
          })

          assert.strictEqual(ensured, "Wish Farm Holds/Habit rewards")

          return yield* Effect.flip(source.apply(person, { _tag: "Unschedule", id: "refused", name: "Tablet" }))
        }).pipe(Effect.provide(layer))

        assert.strictEqual(result.message, "The budget can't be reached: YNAB refused the request (400): Bad request")
        const sent = yield* Ref.get(calls)
        assert.deepStrictEqual(sent, [
          `target c-tablet {"amount":2203100,"date":"2026-10-30"}`,
          "target c-kayak null",
          "move c-landlord to g-done",
          "delete s1",
          "assign 2026-11-01 c-reward -250000"
        ])
      })
  )
})

describe("without the connector", () => {
  it.effect("a suite that doesn't run YNAB has no budget to reach", () =>
    Effect.gen(function* () {
      const source = yield* BudgetSource

      const failures = yield* Effect.all([
        Effect.flip(source.connect(person, "t")),
        Effect.flip(source.disconnect(person)),
        Effect.flip(source.snapshot(person, null)),
        Effect.flip(source.apply(person, { _tag: "Unschedule", id: "s1", name: "Tablet" }))
      ])

      assert.deepStrictEqual(
        failures.map((error) => error.reason),
        Array.from({ length: 4 }, () => "YNAB isn't running in this suite")
      )
    }).pipe(
      Effect.provide(
        ConnectorSource.pipe(
          Layer.provide([
            throughHandler(() => Promise.reject(new Error("no"))),
            settings("habits=http://h.test"),
            BunCrypto.layer
          ])
        )
      )
    )
  )
})
