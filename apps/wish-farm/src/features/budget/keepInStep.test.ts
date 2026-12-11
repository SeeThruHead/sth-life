import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer, Redacted, Ref } from "effect"
import { Base64Url } from "effect/encoding"
import { Day } from "@sth-life/kernel/Day.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import {
  Infrastructure,
  asActor,
  atNow,
  budgetSnapshot,
  goodBudgetToken,
  rowCount,
  signedIn,
  at
} from "../../../test/support.ts"
import { declarationWith } from "../../app/Definition.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { Budget as BudgetService, BudgetSource, BudgetUnavailable } from "../../domains/budget/Budget.ts"
import type { BudgetSchedule, Target } from "../../domains/budget/Snapshot.ts"
import type { Change } from "../../domains/budget/Sync.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { WishName } from "../../domains/plan/Wish.ts"
import { ExpenseName } from "../../domains/plan/Expense.ts"
import { DayOfMonth } from "../../domains/plan/Income.ts"
import * as Plan from "../plan/handlers.ts"
import * as Budget from "./handlers.ts"
import { keepInStep } from "./keepInStep.ts"

type Ynab = {
  readonly target: Target | null
  readonly schedules: ReadonlyArray<BudgetSchedule>
  readonly lose: number
  readonly refuse: boolean
  readonly down: boolean
  readonly moved: ReadonlyArray<string>
  readonly fun: Target | null
}

const leftover: BudgetSchedule = {
  id: "s-old",
  payee: "Tablet",
  amount: dollars(2203.1),
  inflow: false,
  frequency: "never",
  next: Day.make("2026-11-13"),
  categoryId: "c-tablet",
  categoryName: "Tablet",
  wish: true,
  memo: "Wish Farm: w-old",
  accountId: "a-cash",
  payeeId: null
}

const fresh: Ynab = {
  target: { amount: dollars(2203.1), by: Day.make("2026-11-13") },
  schedules: [leftover],
  lose: 0,
  refuse: false,
  down: false,
  moved: [],
  fun: null
}

const after = (state: Ynab, change: Change): Ynab => {
  if (change._tag === "SetTarget")
    return change.categoryId === "c-fun" ? { ...state, fun: change.target } : { ...state, target: change.target }

  if (change._tag === "MoveCategory") return { ...state, moved: [...state.moved, change.categoryId] }

  return { ...state, schedules: state.schedules.filter((each) => each.id !== change.id) }
}

const ynab = Ref.makeUnsafe(fresh)

const FakeYnab = Layer.succeed(
  BudgetSource,
  BudgetSource.of({
    kind: "ynab",
    ensureCategory: () => Effect.die("not used"),
    connect: () => Effect.succeed({ planName: "PAYEE" }),
    disconnect: () => Effect.void,
    assign: () => Effect.void,
    snapshot: () =>
      Effect.flatMap(Ref.get(ynab), (state) =>
        state.down
          ? Effect.fail(new BudgetUnavailable({ reason: "YNAB is down" }))
          : Effect.succeed({
              ...budgetSnapshot,
              completeGroupId: "g-done",
              schedules: state.schedules,
              categories: [{ categoryId: "c-fun", name: "Discretionary", target: state.fun, months: [] }],
              wishCategories: [
                {
                  categoryId: "c-tablet",
                  name: "Tablet",
                  group: "farm" as const,
                  target: state.target,
                  balance: dollars(0),
                  months: []
                }
              ]
            })
      ),
    apply: (_person, change) =>
      Effect.flatMap(Ref.get(ynab), (state) => {
        if (state.refuse) return Effect.fail(new BudgetUnavailable({ reason: "YNAB refused" }))
        const next = after(state, change)

        if (state.lose === 0) return Ref.set(ynab, next)

        return Ref.set(ynab, { ...next, lose: state.lose - 1 }).pipe(
          Effect.andThen(Effect.fail(new BudgetUnavailable({ reason: "no reply" })))
        )
      })
  })
)

const TestYnab = Life.services(
  declarationWith(
    Layer.mergeAll(FakeYnab, Vault.layer(Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => 3)))))
  ),
  Passwords.bun
).pipe(Layer.provideMerge(Infrastructure))

const setUp = Effect.gen(function* () {
  yield* Ref.set(ynab, fresh)
  yield* atNow
  const actor = yield* signedIn
  const run = asActor(actor)
  yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)
  yield* Plan.setPaySchedule
    .run({
      cadence: { _tag: "SemiMonthly" },
      landing: "dayBefore",
      amounts: [{ from: Day.make("2026-01-01"), net: dollars(5000) }]
    })
    .pipe(run)
  yield* Plan.addWish.run({ name: WishName.make("Tablet"), cost: { _tag: "Fixed", amount: dollars(2203.1) } }).pipe(run)

  return { userId: actor.userId, run }
})

const lastSync = Effect.fnUntraced(function* (userId: UserId) {
  const budget = yield* BudgetService
  const connection = yield* budget.connection(userId)

  return connection._tag === "Some" ? connection.value.lastSync : null
})

describe("keeping YNAB in step", () => {
  it.effect("sets this month's target, removes its old scheduled transactions, and a second run changes nothing", () =>
    Effect.gen(function* () {
      const { userId, run } = yield* setUp
      const previewed = yield* Budget.refreshFromBudget.run({}).pipe(run)

      assert.deepStrictEqual(previewed.ynab, {
        changes: [
          { kind: "target", name: "Tablet", amount: dollars(2203.1), date: null },
          { kind: "unschedule", name: "Tablet", amount: null, date: null }
        ]
      })
      const outboxRows = yield* rowCount("framework_outbox")
      assert.strictEqual(outboxRows, 0)

      yield* keepInStep({ userId, force: true })
      const firstSync = yield* lastSync(userId)
      const once = yield* Ref.get(ynab)
      yield* keepInStep({ userId, force: true })

      assert.strictEqual(firstSync, "YNAB matched the plan on 2026-10-24, after 2 changes.")
      assert.deepStrictEqual(once.target, { amount: dollars(2203.1), by: null })
      assert.deepStrictEqual(once.schedules, [])
      const written = yield* Ref.get(ynab)
      assert.deepStrictEqual(written, once)
      const secondSync = yield* lastSync(userId)
      assert.strictEqual(secondSync, "YNAB matched the plan on 2026-10-24.")

      const wishId = (yield* Plan.getPlan.run({}).pipe(run)).wishes[0]?.id

      if (wishId === undefined) return yield* Effect.die("no wish")
      yield* Plan.closeWish.run({ wishId, outcome: "dropped" }).pipe(run)
      const dropped = yield* Budget.refreshFromBudget.run({}).pipe(run)
      yield* keepInStep({ userId, force: true })

      assert.deepStrictEqual(dropped.ynab, { changes: [] })
      const thirdSync = yield* lastSync(userId)
      assert.strictEqual(thirdSync, "YNAB matched the plan on 2026-10-24.")
    }).pipe(Effect.provide(TestYnab))
  )

  it.effect(
    "the category fun money is spent from gets this month's fun money as its target, and once unlinked Wish Farm leaves that target alone",
    () =>
      Effect.gen(function* () {
        const { userId, run } = yield* setUp

        const fun = yield* Plan.addExpense
          .run({
            name: ExpenseName.make("Fun money"),
            kind: "fun",
            cadence: { _tag: "Monthly", day: DayOfMonth.make(28) },
            amount: dollars(400),
            categoryId: "c-fun"
          })
          .pipe(run)

        yield* keepInStep({ userId, force: true })
        const linked = (yield* Ref.get(ynab)).fun
        yield* Plan.changeExpense
          .run({ expenseId: fun.id, name: fun.name, kind: fun.kind, cadence: fun.cadence })
          .pipe(run)
        yield* keepInStep({ userId, force: true })

        assert.deepStrictEqual(linked, { amount: dollars(400), by: null })
        assert.deepStrictEqual((yield* Ref.get(ynab)).fun, { amount: dollars(400), by: null })
      }).pipe(Effect.provide(TestYnab))
  )

  it.effect("a wish the plan stops funding this month loses its target", () =>
    Effect.gen(function* () {
      const { userId, run } = yield* setUp
      yield* keepInStep({ userId, force: true })
      yield* Plan.addWish
        .run({ name: WishName.make("Boat"), cost: { _tag: "Fixed", amount: dollars(90000) } })
        .pipe(run)
      const wishes = (yield* Plan.getPlan.run({}).pipe(run)).wishes
      yield* Plan.reorderWishes.run({ order: wishes.toReversed().map((wish) => wish.id) }).pipe(run)
      const previewed = yield* Budget.refreshFromBudget.run({}).pipe(run)
      yield* keepInStep({ userId, force: true })

      assert.deepStrictEqual(previewed.ynab, {
        changes: [{ kind: "target", name: "Tablet", amount: null, date: null }]
      })
      assert.isNull((yield* Ref.get(ynab)).target)
      const lastSyncText = yield* lastSync(userId)
      assert.strictEqual(lastSyncText, "YNAB matched the plan on 2026-10-24, after 1 change.")
    }).pipe(Effect.provide(TestYnab))
  )

  it.effect(
    "a tracked debt whose last payment has passed loses its schedule and its category moves to Wishes Funded",
    () =>
      Effect.gen(function* () {
        const { userId, run } = yield* setUp
        const rent = budgetSnapshot.schedules.find((each) => each.id === "s-rent")

        if (rent === undefined) return yield* Effect.die("no rent")
        yield* Ref.update(ynab, (state) => ({ ...state, schedules: [...state.schedules, rent] }))
        yield* Budget.refreshFromBudget.run({}).pipe(run)
        const linked = (yield* Plan.getPlan.run({}).pipe(run)).expenses.find((each) => each.budgetId === "s-rent")

        if (linked === undefined) return yield* Effect.die("rent wasn't linked")
        yield* Plan.changeExpense
          .run({
            expenseId: linked.id,
            name: linked.name,
            kind: "debt",
            cadence: linked.cadence,
            balance: { amount: dollars(100), asOf: Day.make("2026-10-24") },
            budgetId: "s-rent"
          })
          .pipe(run)
        yield* at("2026-11-05T16:00:00Z")
        const previewed = yield* Budget.refreshFromBudget.run({}).pipe(run)
        yield* keepInStep({ userId, force: true })
        const state = yield* Ref.get(ynab)

        assert.deepStrictEqual(
          previewed.ynab?.changes
            .filter((change) => change.kind !== "target")
            .map((change) => [change.kind, change.name]),
          [
            ["unschedule", "Tablet"],
            ["complete", "🏠 Housing"],
            ["unschedule", "🏠 Housing"]
          ]
        )
        assert.deepStrictEqual(state.moved, ["c-rent"])
        assert.deepStrictEqual(state.schedules, [])
      }).pipe(Effect.provide(TestYnab))
  )

  it.effect("a change that went through but never answered is seen as done on the next round, not made twice", () =>
    Effect.gen(function* () {
      const { userId } = yield* setUp
      yield* Ref.update(ynab, (state) => ({ ...state, lose: 2 }))

      yield* keepInStep({ userId, force: true })

      assert.deepStrictEqual((yield* Ref.get(ynab)).schedules, [])
      const lastSyncText = yield* lastSync(userId)
      assert.strictEqual(lastSyncText, "YNAB matched the plan on 2026-10-24.")
    }).pipe(Effect.provide(TestYnab))
  )

  it.effect("changes that keep failing are reported and the job fails so the outbox tries again later", () =>
    Effect.gen(function* () {
      const { userId } = yield* setUp
      yield* Ref.update(ynab, (state) => ({ ...state, refuse: true }))
      const refused = yield* Effect.exit(keepInStep({ userId, force: true }))
      const refusedSync = yield* lastSync(userId)
      yield* Ref.update(ynab, (state) => ({ ...state, refuse: false, down: true }))
      const down = yield* Effect.exit(keepInStep({ userId, force: true }))

      assert.isTrue(Exit.isFailure(refused))
      assert.strictEqual(refusedSync, "On 2026-10-24, 2 changes to YNAB didn't take; trying again.")
      assert.isTrue(Exit.isFailure(down))
      const lastSyncText = yield* lastSync(userId)
      assert.strictEqual(lastSyncText, "Couldn't reach YNAB on 2026-10-24: YNAB is down")
    }).pipe(Effect.provide(TestYnab))
  )

  it.effect("with keeping in step off nothing happens unless forced, and without a budget nothing happens at all", () =>
    Effect.gen(function* () {
      const { userId, run } = yield* setUp
      yield* keepInStep({ userId, force: false })
      const untouched = yield* Ref.get(ynab)
      yield* Budget.disconnectBudget.run({}).pipe(run)
      yield* keepInStep({ userId, force: true })

      assert.deepStrictEqual(untouched, fresh)
      const written = yield* Ref.get(ynab)
      assert.deepStrictEqual(written, fresh)
    }).pipe(Effect.provide(TestYnab))
  )

  it.effect("the outbox delivers a queued job and YNAB ends up in step", () =>
    Effect.gen(function* () {
      const { run } = yield* setUp
      yield* Budget.keepBudgetInStep.run({}).pipe(run)
      const delivered = yield* (yield* Outbox).deliverDue

      assert.strictEqual(delivered, 1)
      assert.deepStrictEqual((yield* Ref.get(ynab)).schedules, [])
    }).pipe(Effect.provide(TestYnab))
  )

  it.effect("turning it on, asking for it now, or refreshing while it's on each queue one job", () =>
    Effect.gen(function* () {
      const { run } = yield* setUp
      const set = yield* Budget.setBudgetSync.run({ keepInStep: true }).pipe(run)
      yield* Budget.keepBudgetInStep.run({}).pipe(run)
      yield* Budget.refreshFromBudget.run({}).pipe(run)
      const off = yield* Budget.setBudgetSync.run({ keepInStep: false }).pipe(run)

      assert.deepStrictEqual([set?.keepInStep, off?.keepInStep], [true, false])
      const outboxRows = yield* rowCount("framework_outbox")
      assert.strictEqual(outboxRows, 3)
    }).pipe(Effect.provide(TestYnab))
  )
})
