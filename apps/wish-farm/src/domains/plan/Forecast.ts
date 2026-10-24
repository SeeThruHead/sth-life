import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cash } from "./Events.ts"
import { ExpenseName } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import type { Income, LumpSum, PaySchedule } from "./Income.ts"
import { LedgerDay, forecast } from "./Timeline.ts"
import { WishName } from "./Wish.ts"
import type { Wish } from "./Wish.ts"

export const ForecastView = Schema.Struct({
  today: Day,
  until: Day,
  funded: Schema.Array(Schema.Struct({ wishId: WishId, name: WishName, day: Day })),
  waiting: Schema.Array(Schema.Struct({ wishId: WishId, name: WishName })),
  missed: Schema.Array(WishId),
  ended: Schema.Array(Schema.Struct({ expenseId: ExpenseId, name: ExpenseName, day: Day })),
  ledger: Schema.Array(LedgerDay),
  cash: Schema.Int
})
export type ForecastView = typeof ForecastView.Type

export type Planned = {
  readonly schedule: PaySchedule | null
  readonly cash: Cash | null
  readonly lumpSums: ReadonlyArray<LumpSum>
  readonly incomes: ReadonlyArray<Income>
  readonly expenses: ReadonlyArray<Expense>
  readonly wishes: ReadonlyArray<Wish>
}

export const forecastView = (planned: Planned, today: Day, until: Day): ForecastView => {
  const result = forecast({
    today,
    until,
    cash: planned.cash?.cash ?? cents(0),
    floor: planned.cash?.floor ?? cents(0),
    schedule: planned.schedule ?? undefined,
    lumpSums: planned.lumpSums,
    incomes: planned.incomes,
    expenses: planned.expenses,
    wishes: planned.wishes
  })

  return {
    today,
    until,
    funded: planned.wishes.flatMap((wish) => {
      const day = result.funded.get(wish.id)

      return day === undefined ? [] : [{ wishId: wish.id, name: wish.name, day }]
    }),
    waiting: planned.wishes
      .filter((wish) => !result.funded.has(wish.id))
      .map((wish) => ({ wishId: wish.id, name: wish.name })),
    missed: result.missed,
    ended: planned.expenses.flatMap((expense) => {
      const day = result.ended.get(expense.id)

      return day === undefined ? [] : [{ expenseId: expense.id, name: expense.name, day }]
    }),
    ledger: result.ledger,
    cash: result.cash
  }
}
