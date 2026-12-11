import { assert, describe, expect, it } from "@effect/vitest"
import { Effect, Exit, Layer, Option, Ref } from "effect"
import { RpcTest } from "effect/rpc"
import { SqlClient } from "effect/sql"
import { BudgetApi, BudgetRefused } from "@sth-life/budget-contract/Budget.ts"
import type { Account, CategoryGroup, MonthDetail, Transaction } from "@sth-life/budget-contract/Budget.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { asActor, at, atNow, Infrastructure, NoOutsideCalls, signedIn } from "../../../test/support.ts"
import { declaration } from "../../app/Definition.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { Connector, Ynab } from "../../domains/ynab/Ynab.ts"
import { YnabRepo } from "../../domains/ynab/YnabRepo.ts"
import * as ConfigurationHandlers from "../configuration/handlers.ts"
import * as Handlers from "./handlers.ts"
import { syncEveryone, syncing } from "./scheduled.ts"
import { Budgets } from "../../domains/budgets/Budgets.ts"

const november = Month.make("2026-11")

const account = (id: string, name: string, extra: Partial<Account>): Account => ({
  id,
  name,
  type: "checking",
  on_budget: true,
  closed: false,
  deleted: false,
  balance: 0,
  cleared_balance: 0,
  ...extra
})

const category = (id: string, name: string, group: string) => ({
  id,
  category_group_id: group,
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
  goal_target_month: null
})

const groups: ReadonlyArray<CategoryGroup> = [
  {
    id: "internal",
    name: "Internal Master Category",
    hidden: false,
    deleted: false,
    categories: [category("inflow", "Inflow: Ready to Assign", "internal")]
  },
  { id: "bills", name: "Bills", hidden: false, deleted: false, categories: [category("rent", "Rent", "bills")] },
  {
    id: "everyday",
    name: "Everyday",
    hidden: false,
    deleted: false,
    categories: [category("groceries", "Groceries", "everyday")]
  }
]

const spent = (id: string, extra: Partial<Transaction>): Transaction => ({
  id,
  date: "2026-11-03",
  amount: -50000,
  memo: null,
  account_id: "chequing",
  payee_id: "store",
  payee_name: "Store",
  category_id: "groceries",
  transfer_account_id: null,
  transfer_transaction_id: null,
  cleared: "cleared",
  approved: true,
  flag_color: null,
  deleted: false,
  subtransactions: [],
  ...extra
})

type Fake = {
  readonly connected: boolean
  readonly failing: boolean
  readonly accounts: ReadonlyArray<Account>
  readonly transactions: ReadonlyArray<Transaction>
  readonly november: MonthDetail
}

const consistent: Fake = {
  connected: false,
  failing: false,
  accounts: [
    account("chequing", "Chequing", { balance: 3000000, cleared_balance: 3000000 }),
    account("house", "House", { type: "otherAsset", on_budget: false, balance: 5000000, cleared_balance: 5000000 })
  ],
  transactions: [
    spent("pay", { date: "2026-11-01", amount: 2000000, category_id: "inflow", payee_id: null }),
    spent("groceries-run", {})
  ],
  november: {
    month: "2026-11-01",
    to_be_budgeted: 1450000,
    categories: [
      { id: "rent", name: "Rent", budgeted: 1200000, activity: 0, balance: 1300000, deleted: false },
      { id: "groceries", name: "Groceries", budgeted: 300000, activity: -50000, balance: 250000, deleted: false }
    ]
  }
}

const refused = (reason: string) => new BudgetRefused({ reason })

const unused = () => Effect.die("not used by Budget's copy")

const fakeHandlers = (fake: Ref.Ref<Fake>) => {
  const reading = <A>(answer: (state: Fake) => A) =>
    Effect.flatMap(Ref.get(fake), (state) => {
      if (state.failing) return Effect.fail(refused("YNAB refused the request (503): down"))

      return state.connected ? Effect.succeed(answer(state)) : Effect.fail(refused("no YNAB account is connected"))
    })

  return BudgetApi.toLayer(
    BudgetApi.of({
      Connect: ({ token }) =>
        token === "good"
          ? Effect.as(
              Ref.update(fake, (state) => ({ ...state, connected: true })),
              { planName: "Household" }
            )
          : Effect.fail(refused("YNAB refused the request (401): Unauthorized")),
      Disconnect: unused,
      Connection: () => Effect.map(Ref.get(fake), (state) => (state.connected ? { planName: "Household" } : null)),
      Categories: () => reading(() => groups),
      Accounts: () => reading((state) => state.accounts),
      CurrentMonth: () => reading(() => ({ month: "2026-11-01", to_be_budgeted: 1450000 })),
      MonthOf: ({ month }) => reading((state) => ({ ...state.november, month })),
      Months: () =>
        reading(() => [
          { month: "2026-10-01", budgeted: 0, to_be_budgeted: 0, deleted: false },
          { month: "2026-11-01", budgeted: 1500000, to_be_budgeted: 1450000, deleted: false },
          { month: "2026-12-01", budgeted: 0, to_be_budgeted: 0, deleted: true }
        ]),
      Scheduled: () => reading(() => []),
      Transactions: () => reading((state) => state.transactions),
      Payees: () =>
        reading(() => [
          { id: "start", name: "Starting Balance", transfer_account_id: null, deleted: false },
          { id: "store", name: "Store", transfer_account_id: null, deleted: false }
        ]),
      SetTarget: unused,
      MoveCategory: unused,
      Unschedule: unused,
      EnsureCategory: unused,
      Assign: unused
    })
  )
}

const connectorOver = (fake: Ref.Ref<Fake>) =>
  Layer.effect(
    Connector,
    Effect.map(RpcTest.makeClient(BudgetApi), (calls) => Connector.of({ calls: Option.some(calls) }))
  ).pipe(Layer.provide(fakeHandlers(fake)))

const servicesWith = (connector: Layer.Layer<Connector>) =>
  Life.services(
    {
      ...declaration,
      domains: Budgets.routing(
        Layer.mergeAll(
          Configuration.layer,
          Transactions.layer,
          Ynab.layerNoDeps.pipe(Layer.provide([YnabRepo.layer, connector]))
        )
      )
    },
    Passwords.bun
  ).pipe(Layer.provide(NoOutsideCalls), Layer.provideMerge(Infrastructure))

const withFake = Effect.fnUntraced(function* <A, E, R>(test: (fake: Ref.Ref<Fake>) => Effect.Effect<A, E, R>) {
  const fake = yield* Ref.make(consistent)

  return yield* test(fake).pipe(Effect.provide(servicesWith(connectorOver(fake))))
})

const deliverAll = Effect.flatMap(Outbox, (outbox) => outbox.deliverDue)

describe("copying YNAB into Budget", () => {
  it.effect("connects, starts on November 1, syncs, and the audit finds nothing that differs from YNAB", () =>
    withFake(
      Effect.fnUntraced(function* () {
        yield* at("2026-11-01T14:00:00Z")
        const actor = yield* signedIn
        const run = asActor(actor)

        const before = yield* Handlers.getYnabCopy.run({}).pipe(run)
        const early = yield* Handlers.startYnabCopy.run({ start: november }).pipe(run, Effect.flip)
        const wrongToken = yield* Handlers.connectYnab.run({ token: "nope" }).pipe(run, Effect.flip)
        const connected = yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        yield* Handlers.startYnabCopy.run({}).pipe(run)
        const started = yield* Handlers.getYnabCopy.run({}).pipe(run)
        yield* deliverAll
        const synced = yield* Handlers.getYnabCopy.run({}).pipe(run)
        const again = yield* Handlers.startYnabCopy.run({ start: november }).pipe(run, Effect.flip)
        const setup = yield* ConfigurationHandlers.getBudget.run({ withHidden: true }).pipe(run)

        assert.deepStrictEqual(before, { connected: null, problem: null, copy: null })
        assert.strictEqual(early.message, "Connect YNAB first")
        assert.strictEqual(wrongToken.message, "YNAB refused the request (401): Unauthorized")
        assert.deepStrictEqual(connected, { planName: "Household" })
        assert.strictEqual(started.copy?.syncedAt, null)
        expect(synced).toMatchObject({
          connected: "Household",
          copy: { start: "2026-11", planName: "Household", error: null, audit: { month: "2026-11", differences: [] } }
        })
        assert.strictEqual(again._tag, "CopyStarted")
        assert.deepStrictEqual(
          [
            setup.name,
            setup.firstMonth,
            setup.accounts.map((each) => each.name),
            setup.groups.map((each) => each.name)
          ],
          ["Household", "2026-10", ["Chequing", "House"], ["Bills", "Everyday"]]
        )
      })
    )
  )

  it.effect("syncs again on demand, follows what changed in YNAB, and still matches", () =>
    withFake(
      Effect.fnUntraced(function* (fake: Ref.Ref<Fake>) {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        yield* Handlers.startYnabCopy.run({ start: november }).pipe(run)
        yield* deliverAll
        yield* Ref.update(fake, (state) => ({
          ...state,
          accounts: state.accounts.map((each) =>
            each.id === "chequing" ? { ...each, balance: 2980000, cleared_balance: 2980000 } : each
          ),
          transactions: [...state.transactions, spent("coffee", { amount: -20000 })],
          november: {
            ...state.november,
            categories: state.november.categories.map((each) =>
              each.id === "groceries" ? { ...each, activity: -70000, balance: 230000 } : each
            )
          }
        }))

        yield* Handlers.syncFromYnab.run({}).pipe(run)
        const synced = yield* Handlers.getYnabCopy.run({ audit: false }).pipe(run)
        yield* Handlers.syncFromYnab.run({ audit: false }).pipe(run)
        const audited = yield* Handlers.getYnabCopy.run({}).pipe(run)

        assert.strictEqual(synced.copy?.audit, null)
        assert.deepStrictEqual(audited.copy?.audit?.differences, [])
      })
    )
  )

  it.effect("the audit lists what differs when Budget and YNAB disagree", () =>
    withFake(
      Effect.fnUntraced(function* (fake: Ref.Ref<Fake>) {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        yield* Handlers.startYnabCopy.run({ start: november }).pipe(run)
        yield* Ref.update(fake, (state) => ({ ...state, november: { ...state.november, to_be_budgeted: 1 } }))
        yield* deliverAll

        const audited = yield* Handlers.getYnabCopy.run({}).pipe(run)

        assert.deepStrictEqual(audited.copy?.audit?.differences, [
          { what: "ready", name: "Ready to Assign", field: "ready", ynab: 1, budget: 1450000 }
        ])
      })
    )
  )

  it.effect("a failed read is recorded, retried by the outbox, and reported to whoever asked", () =>
    withFake(
      Effect.fnUntraced(function* (fake: Ref.Ref<Fake>) {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        yield* Handlers.startYnabCopy.run({ start: november }).pipe(run)
        yield* Ref.update(fake, (state) => ({ ...state, failing: true }))
        yield* deliverAll

        const failed = yield* Handlers.syncFromYnab.run({}).pipe(run, Effect.flip)
        const shown = yield* Handlers.getYnabCopy.run({}).pipe(run)

        const delivered = yield* Effect.flatMap(syncing, (deliverers) =>
          Effect.exit(deliverers[0]?.deliver(JSON.stringify({ userId: actor.userId })) ?? Effect.void)
        )

        yield* syncEveryone

        assert.strictEqual(failed.message, "YNAB refused the request (503): down")
        expect(shown).toMatchObject({
          problem: null,
          copy: { syncedAt: null, error: "YNAB refused the request (503): down" }
        })
        assert.isTrue(Exit.isFailure(delivered))
      })
    )
  )

  it.effect("starts only on someone with no budget, and syncs only a copy that has started", () =>
    withFake(
      Effect.fnUntraced(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        const notStarted = yield* Handlers.syncFromYnab.run({}).pipe(run, Effect.flip)
        yield* ConfigurationHandlers.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
        const exists = yield* Handlers.startYnabCopy.run({ start: november }).pipe(run, Effect.flip)

        assert.strictEqual(notStarted._tag, "NoCopy")
        assert.strictEqual(exists._tag, "BudgetExists")
        assert.strictEqual(notStarted.message, "The YNAB copy hasn't started")
      })
    )
  )

  it.effect("the hourly sync copies everyone who started, and skips whoever's copy is gone", () =>
    withFake(
      Effect.fnUntraced(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        yield* Handlers.startYnabCopy.run({ start: november }).pipe(run)

        yield* syncEveryone
        const ynab = yield* Ynab
        yield* Effect.flatMap(
          syncing,
          (deliverers) =>
            deliverers[0]?.deliver(JSON.stringify({ userId: UserId.make("01900000-0000-7000-8000-0000000000ff") })) ??
            Effect.void
        )

        const copyView = yield* Handlers.getYnabCopy.run({}).pipe(run)
        expect(copyView).toMatchObject({ copy: { audit: { differences: [] } } })
        const copying = yield* ynab.copying
        assert.deepStrictEqual(copying, [actor.userId])
      })
    )
  )
})

describe("reaching YNAB", () => {
  it.effect("a sync after YNAB was disconnected fails with the reason", () =>
    withFake(
      Effect.fnUntraced(function* (fake: Ref.Ref<Fake>) {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        yield* Handlers.connectYnab.run({ token: "good" }).pipe(run)
        yield* Handlers.startYnabCopy.run({ start: november }).pipe(run)
        yield* Ref.update(fake, (state) => ({ ...state, connected: false }))

        assert.strictEqual(
          (yield* Handlers.syncFromYnab.run({}).pipe(run, Effect.flip)).message,
          "YNAB isn't connected"
        )
      })
    )
  )

  it.effect("a copy table that can't be read is a defect", () =>
    withFake(
      Effect.fnUntraced(function* () {
        yield* atNow
        const actor = yield* signedIn
        const sql = yield* SqlClient.SqlClient
        yield* sql`DROP TABLE ynab_copies`

        const outcome = yield* Effect.exit(Handlers.getYnabCopy.run({}).pipe(asActor(actor)))
        assert.isTrue(Exit.hasDies(outcome))
      })
    )
  )

  it.effect("says so when the connector isn't running in this suite", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const shown = yield* Handlers.getYnabCopy.run({}).pipe(asActor(actor))

      assert.deepStrictEqual(shown, { connected: null, problem: "The YNAB connector isn't running", copy: null })
    }).pipe(Effect.provide(servicesWith(Layer.succeed(Connector)(Connector.of({ calls: Option.none() })))))
  )

  it.effect("says so for someone the identity service doesn't know", () =>
    withFake(
      Effect.fnUntraced(function* () {
        yield* atNow
        const identity = yield* Identity
        yield* identity.provisionUser({ subject: Subject.make("pocket-id|other"), displayName: DisplayName.make("O") })
        const stranger = Actor.of({ userId: UserId.make("01900000-0000-7000-8000-0000000000ee") })
        const shown = yield* Handlers.getYnabCopy.run({}).pipe(asActor(stranger))

        assert.strictEqual(shown.problem, "That person isn't known here")
      })
    )
  )
})
