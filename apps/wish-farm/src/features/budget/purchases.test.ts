import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Redacted, Ref } from "effect"
import { Base64Url } from "effect/encoding"
import { Day } from "@sth-life/kernel/Day.ts"
import { Infrastructure, asActor, atNow, budgetSnapshot, goodBudgetToken, signedIn } from "../../../test/support.ts"
import { declarationWith } from "../../app/Definition.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { BudgetSource } from "../../domains/budget/Budget.ts"
import type { BudgetLine, MonthMoney } from "../../domains/budget/Snapshot.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { ExpenseName } from "../../domains/plan/Expense.ts"
import { DayOfMonth } from "../../domains/plan/Income.ts"
import { WishName } from "../../domains/plan/Wish.ts"
import { WishId } from "../../kernel/Ids.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import * as Plan from "../plan/handlers.ts"
import * as Budget from "./handlers.ts"

type Ynab = { readonly lines: ReadonlyArray<BudgetLine>; readonly funAssigned: number }

const oct = Day.make("2026-10-01")

const line = (lineId: string, memo: string, spent: number, categoryId = "c-fun"): BudgetLine => ({
  lineId,
  day: Day.make("2026-10-20"),
  spent: signedDollars(spent),
  memo,
  categoryId
})

const ynab = Ref.makeUnsafe<Ynab>({ lines: [], funAssigned: 0 })

const month = (assigned: number): ReadonlyArray<MonthMoney> => [{ month: oct, assigned, heldBefore: 0 }]

const FakeYnab = Layer.succeed(
  BudgetSource,
  BudgetSource.of({
    kind: "ynab",
    ensureCategory: () => Effect.die("not used"),
    connect: () => Effect.succeed({ planName: "PAYEE" }),
    disconnect: () => Effect.void,
    assign: () => Effect.void,
    snapshot: () =>
      Effect.map(Ref.get(ynab), (state) => ({
        ...budgetSnapshot,
        lines: state.lines,
        categories: [{ categoryId: "c-fun", name: "Discretionary", target: null, months: month(state.funAssigned) }],
        wishCategories: [
          {
            categoryId: "c-tablet",
            name: "Tablet",
            group: "farm" as const,
            target: null,
            balance: dollars(400),
            months: month(dollars(400))
          }
        ]
      })),
    apply: () => Effect.void
  })
)

const TestYnab = Life.services(
  declarationWith(
    Layer.mergeAll(FakeYnab, Vault.layer(Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => 3)))))
  ),
  Passwords.bun
).pipe(Layer.provideMerge(Infrastructure))

const setUp = Effect.gen(function* () {
  yield* Ref.set(ynab, {
    lines: [line("t-tablet", "#wf tablet", 1300), line("t-mic", "Gift #wf", 80, "c-gift")],
    funAssigned: dollars(2300)
  })
  yield* atNow
  const user = yield* signedIn
  const run = asActor(user)
  yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)
  yield* Budget.setBudgetSync.run({ keepInStep: false }).pipe(run)
  yield* Plan.addExpense
    .run({
      name: ExpenseName.make("Fun money"),
      kind: "fun",
      cadence: { _tag: "Monthly", day: DayOfMonth.make(1) },
      amount: dollars(2000),
      startsOn: Day.make("2026-01-01"),
      categoryId: "c-fun"
    })
    .pipe(run)
  yield* Plan.addWish.run({ name: WishName.make("Tablet"), cost: { _tag: "Fixed", amount: dollars(1200) } }).pipe(run)

  const mic = yield* Plan.addWish
    .run({ name: WishName.make("Mic arm"), cost: { _tag: "Fixed", amount: dollars(100) } })
    .pipe(run)

  return { run, mic }
})

describe("purchases tagged #wf in YNAB", () => {
  it.effect(
    "a tagged purchase from fun money marks its wish bought; what's put back into fun money counts until it's even, and then the wish closes",
    () =>
      Effect.gen(function* () {
        const { run } = yield* setUp
        const refreshed = yield* Budget.refreshFromBudget.run({}).pipe(run)
        const tablet = (yield* Plan.getPlan.run({}).pipe(run)).wishes.find((wish) => wish.name === "Tablet")

        assert.deepStrictEqual([refreshed.bought, refreshed.unmatched], [["Tablet"], 1])
        assert.deepStrictEqual(tablet?.bought, {
          on: Day.make("2026-10-20"),
          amount: dollars(1300),
          categoryId: "c-fun",
          categoryName: "Discretionary",
          own: false,
          lineIds: ["t-tablet"]
        })
        assert.strictEqual(tablet?.saved?.amount, dollars(700))

        const again = yield* Budget.refreshFromBudget.run({}).pipe(run)
        assert.deepStrictEqual([again.bought, again.unmatched], [[], 1])

        yield* Ref.update(ynab, (state) => ({ ...state, funAssigned: dollars(3000) }))
        yield* Budget.refreshFromBudget.run({}).pipe(run)
        const names = (yield* Plan.getPlan.run({}).pipe(run)).wishes.map((wish) => wish.name)

        assert.deepStrictEqual(names, ["Mic arm"])
      }).pipe(Effect.provide(TestYnab))
  )

  it.effect(
    "a tagged purchase that matched no wish is listed until it's picked, and a refund takes the purchase back",
    () =>
      Effect.gen(function* () {
        const { run, mic } = yield* setUp
        yield* Budget.refreshFromBudget.run({}).pipe(run)
        const listed = (yield* Plan.getPlan.run({}).pipe(run)).unmatched
        yield* Plan.pickPurchase.run({ lineId: "t-mic", wishId: mic.id }).pipe(run)
        const picked = yield* Budget.refreshFromBudget.run({}).pipe(run)
        const after = yield* Plan.getPlan.run({}).pipe(run)

        assert.deepStrictEqual(listed, [
          { lineId: "t-mic", day: Day.make("2026-10-20"), amount: signedDollars(80), memo: "Gift #wf" }
        ])
        assert.deepStrictEqual([picked.bought, picked.unmatched, after.unmatched], [["Mic arm"], 0, []])

        yield* Ref.update(ynab, (state) => ({
          ...state,
          lines: [...state.lines, line("t-back", "#wf tablet", -1300)]
        }))
        yield* Budget.refreshFromBudget.run({}).pipe(run)
        const tablet = (yield* Plan.getPlan.run({}).pipe(run)).wishes.find((wish) => wish.name === "Tablet")

        assert.isUndefined(tablet?.bought)
        assert.strictEqual(tablet?.saved?.amount, dollars(400))

        const missing = yield* Effect.flip(
          Plan.pickPurchase
            .run({ lineId: "t-mic", wishId: WishId.make("01900000-0000-7000-8000-a00000000099") })
            .pipe(run)
        )

        assert.strictEqual(missing._tag, "WishNotFound")
      }).pipe(Effect.provide(TestYnab))
  )
})
