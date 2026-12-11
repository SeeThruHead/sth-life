import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { addMonths } from "../../kernel/Calendar.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import type { Cash } from "./Events.ts"
import { ExpenseName } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import type { Income, LumpSum, PaySchedule } from "./Income.ts"
import { LedgerDay, forecast } from "./Timeline.ts"
import { WishName, kindOf, priceOf } from "./Wish.ts"
import type { WishKind } from "./Wish.ts"
import type { Wish } from "./Wish.ts"
import { defaultAllocation } from "./Allocation.ts"
import type { Allocation } from "./Allocation.ts"

export const ForecastView = Schema.Struct({
  today: Day,
  until: Day,
  projected: Schema.Boolean,
  funded: Schema.Array(Schema.Struct({ wishId: WishId, name: WishName, day: Day })),
  waiting: Schema.Array(Schema.Struct({ wishId: WishId, name: WishName, left: Private.amount(Schema.Int) })),
  missed: Schema.Array(WishId),
  ended: Schema.Array(Schema.Struct({ expenseId: ExpenseId, name: ExpenseName, day: Day })),
  ledger: Schema.Array(LedgerDay),
  cash: Private.amount(Schema.Int)
})

export type ForecastView = typeof ForecastView.Type

export type Planned = {
  readonly schedule: PaySchedule | null
  readonly cash: Cash | null
  readonly lumpSums: ReadonlyArray<LumpSum>
  readonly incomes: ReadonlyArray<Income>
  readonly expenses: ReadonlyArray<Expense>
  readonly wishes: ReadonlyArray<Wish>
  readonly allocation?: Allocation | null
}

const forecastTo = (planned: Planned, today: Day, until: Day) =>
  forecast({
    today,
    until,
    cash: planned.cash?.cash ?? 0,
    floor: planned.cash?.floor ?? cents(0),
    schedule: planned.schedule ?? undefined,
    lumpSums: planned.lumpSums,
    incomes: planned.incomes,
    expenses: planned.expenses,
    wishes: planned.wishes,
    allocation: planned.allocation ?? defaultAllocation,
    held: new Map((planned.cash?.held ?? []).map((each) => [each.categoryId, each.amount] as const))
  })

const earns = (ledger: ReadonlyArray<LedgerDay>): boolean =>
  ledger.some((entry) => entry.movements.some((movement) => movement._tag === "Income"))

export const forecastView = (planned: Planned, today: Day, until: Day): ForecastView => {
  const full = forecastTo(planned, today, until)
  const projected = earns(full.ledger)
  const end = projected ? until : addMonths(today, 1)
  const result = projected ? full : forecastTo(planned, today, end)

  return {
    today,
    until: end,
    projected,
    funded: planned.wishes.flatMap((wish) => {
      const day = result.funded.get(wish.id)

      return day === undefined ? [] : [{ wishId: wish.id, name: wish.name, day }]
    }),
    waiting: planned.wishes.flatMap((wish) => {
      const left = result.left.get(wish.id)

      return left === undefined ? [] : [{ wishId: wish.id, name: wish.name, left }]
    }),
    missed: result.missed,
    ended: planned.expenses.flatMap((expense) => {
      const day = result.ended.get(expense.id)

      return day === undefined ? [] : [{ expenseId: expense.id, name: expense.name, day }]
    }),
    ledger: result.ledger,
    cash: result.cash
  }
}

export type Funding = {
  readonly wishId: WishId
  readonly name: string
  readonly cost: Cents | null
  readonly fundedOn: Day | null
  readonly thisMonth: Cents
  readonly paidFrom: string | null
}

const costOf = (wish: Wish, expenses: ReadonlyArray<Expense>): Cents | null => {
  if (wish.cost._tag === "Fixed") return cents(priceOf(wish, wish.cost.amount))
  const paysOff = wish.cost.expenseId

  return expenses.find((expense) => expense.id === paysOff)?.balance?.amount ?? null
}

const putInThisMonth = (view: ForecastView, wishId: string): Cents =>
  cents(
    view.ledger
      .filter((entry) => entry.day.slice(0, 7) === view.today.slice(0, 7))
      .flatMap((entry) => entry.movements)
      .reduce(
        (sum, movement) => sum + (movement._tag === "Saved" && movement.wishId === wishId ? movement.amount : 0),
        0
      )
  )

const paidFromOf = (wish: Wish): string | null => {
  if (wish.bought === undefined) return null

  return wish.bought.own ? null : wish.bought.categoryId
}

export const fundingOf = (planned: Planned, today: Day): ReadonlyArray<Funding> => {
  const view = forecastView(planned, today, addMonths(today, 36))

  return planned.wishes.map((wish) => ({
    wishId: wish.id,
    thisMonth: putInThisMonth(view, wish.id),
    name: wish.name,
    paidFrom: paidFromOf(wish),
    cost: costOf(wish, planned.expenses),
    fundedOn: view.funded.find((funded) => funded.wishId === wish.id)?.day ?? null
  }))
}

const started = (wish: Wish, today: Day): boolean => wish.startsOn === undefined || wish.startsOn <= today

const stillShort = (wish: Wish, expenses: ReadonlyArray<Expense>): boolean => {
  const cost = costOf(wish, expenses)

  return cost !== null && (wish.saved?.amount ?? 0) < cost
}

export const currentWish = (
  planned: { readonly wishes: ReadonlyArray<Wish>; readonly expenses: ReadonlyArray<Expense> },
  kind: WishKind,
  today: Day
): Wish | undefined =>
  planned.wishes.find((wish) => kindOf(wish) === kind && started(wish, today) && stillShort(wish, planned.expenses))
