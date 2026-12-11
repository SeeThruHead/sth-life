import type { Day } from "@sth-life/kernel/Day.ts"
import type { ForecastView } from "../../../domains/plan/Forecast.ts"
import type { LedgerDay, Movement } from "../../../domains/plan/Timeline.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { money } from "../../lib/format.ts"

export type Earned = { readonly label: string; readonly amount: number; readonly once: boolean }

export type Share = {
  readonly label: string
  readonly amount: number
  readonly balance: number
  readonly cost: number | null
  readonly full: boolean
}

export type Entry =
  | {
      readonly _tag: "Payday"
      readonly day: Day
      readonly earned: ReadonlyArray<Earned>
      readonly expenses: number | null
      readonly shares: ReadonlyArray<Share>
    }
  | { readonly _tag: "Saved"; readonly day: Day; readonly shares: ReadonlyArray<Share> }
  | {
      readonly _tag: "Ends"
      readonly day: Day
      readonly label: string
      readonly freed: number
      readonly every: string | null
    }
  | { readonly _tag: "Missed"; readonly day: Day; readonly label: string }

type Expense = PlanView["expenses"][number]

type Saved = Extract<Movement, { readonly _tag: "Saved" }>

const costOf = (plan: PlanView, wishId: string): number | null => {
  const wish = plan.wishes.find((each) => each.id === wishId)

  if (wish === undefined) return null

  if (wish.cost._tag === "Fixed") return wish.cost.amount
  const target = wish.cost.expenseId

  return plan.expenses.find((expense) => expense.id === target)?.balance?.amount ?? null
}

const shareOf = (plan: PlanView, saved: Saved): Share => ({
  label: saved.label,
  amount: saved.amount,
  balance: saved.balance,
  cost: costOf(plan, saved.wishId),
  full: saved.funded
})

const merged = (shares: ReadonlyArray<Share>, share: Share): ReadonlyArray<Share> => {
  const earlier = shares.find((each) => each.label === share.label)

  if (earlier === undefined) return [...shares, share]

  return shares.map((each) =>
    each === earlier ? { ...share, amount: earlier.amount + share.amount, full: earlier.full || share.full } : each
  )
}

const sharesIn = (plan: PlanView, entry: LedgerDay): ReadonlyArray<Share> =>
  entry.movements
    .flatMap((movement) =>
      movement._tag === "Saved" && (movement.amount > 0 || movement.funded) ? [shareOf(plan, movement)] : []
    )
    .reduce(merged, [])

const earnedIn = (entry: LedgerDay): ReadonlyArray<Earned> =>
  entry.movements.flatMap((movement) =>
    movement._tag === "Income"
      ? [
          {
            label: movement.estimate ? `${movement.label} (average)` : movement.label,
            amount: movement.amount,
            once: movement.once
          }
        ]
      : []
  )

const paidIn = (entry: LedgerDay): number =>
  entry.movements.reduce((sum, movement) => sum + (movement._tag === "Paid" ? movement.amount : 0), 0)

const expensesFrom = (ledger: ReadonlyArray<LedgerDay>, day: Day, next: Day | undefined): number =>
  ledger
    .filter((entry) => entry.day >= day && (next === undefined || entry.day < next))
    .reduce((sum, entry) => sum + paidIn(entry), 0)

const every: { readonly [tag in Expense["cadence"]["_tag"]]: string | null } = {
  Monthly: "a month",
  Biweekly: "every two weeks",
  Yearly: "a year",
  Once: null
}

const endOf = (expense: Expense, day: Day): Entry => ({
  _tag: "Ends",
  day,
  label: expense.name,
  freed: expense.amounts.at(-1)?.amount ?? 0,
  every: every[expense.cadence._tag]
})

const biggest = (found: Earned | undefined, earning: Earned): Earned | undefined =>
  found === undefined || earning.amount > found.amount ? earning : found

const paycheckOf = (ledger: ReadonlyArray<LedgerDay>): string | undefined =>
  ledger
    .flatMap(earnedIn)
    .filter((earning) => !earning.once)
    .reduce<Earned | undefined>(biggest, undefined)?.label

const moneyDays = (plan: PlanView, ledger: ReadonlyArray<LedgerDay>): ReadonlyArray<Entry> => {
  const paycheck = paycheckOf(ledger)

  const paydays = ledger
    .filter((entry) => earnedIn(entry).some((earning) => earning.label === paycheck))
    .map((entry) => entry.day)

  return ledger.flatMap((entry): ReadonlyArray<Entry> => {
    const earned = earnedIn(entry)
    const shares = sharesIn(plan, entry)

    if (earned.length > 0) {
      const next = paydays.find((payday) => payday > entry.day)
      const expenses = paydays.includes(entry.day) ? expensesFrom(ledger, entry.day, next) : null

      return [{ _tag: "Payday", day: entry.day, earned, expenses, shares }]
    }

    return shares.length === 0 ? [] : [{ _tag: "Saved", day: entry.day, shares }]
  })
}

const endedIn = (plan: PlanView, forecast: ForecastView): ReadonlyArray<Entry> => {
  const ended = forecast.ended.flatMap((each) =>
    plan.expenses.filter((expense) => expense.id === each.expenseId).map((expense) => endOf(expense, each.day))
  )

  const scheduled = plan.expenses.flatMap((expense) => {
    const endsOn = expense.endsOn

    if (endsOn === undefined || endsOn < forecast.today || endsOn > forecast.until) return []

    return forecast.ended.some((each) => each.expenseId === expense.id) ? [] : [endOf(expense, endsOn)]
  })

  return [...ended, ...scheduled]
}

const missedIn = (plan: PlanView, forecast: ForecastView): ReadonlyArray<Entry> =>
  plan.wishes.flatMap((wish) =>
    forecast.missed.includes(wish.id) && wish.deadline !== undefined
      ? [{ _tag: "Missed" as const, day: wish.deadline, label: wish.name }]
      : []
  )

const rank: { readonly [tag in Entry["_tag"]]: number } = { Payday: 0, Saved: 0, Ends: 1, Missed: 2 }

const lastFunded = (forecast: ForecastView): Day | null =>
  forecast.waiting.length > 0
    ? null
    : (forecast.funded
        .map((each) => each.day)
        .toSorted()
        .at(-1) ?? null)

export const feedOf = (plan: PlanView, forecast: ForecastView): ReadonlyArray<Entry> => {
  const end = lastFunded(forecast)

  return [...moneyDays(plan, forecast.ledger), ...endedIn(plan, forecast), ...missedIn(plan, forecast)]
    .filter((entry) => end === null || entry.day <= end)
    .toSorted((a, b) => a.day.localeCompare(b.day) || rank[a._tag] - rank[b._tag])
}

export const onDay = (entries: ReadonlyArray<Entry>, day: Day): ReadonlyArray<Entry> =>
  entries.filter((entry) => entry.day === day)

export const progressOf = (share: Share): string => {
  if (share.full) return "Full 🎉"

  if (share.cost === null) return `now ${money(share.balance)}`

  return `${money(share.balance)} of ${money(share.cost)}`
}

export const titleOf = (earned: ReadonlyArray<Earned>): string =>
  earned.length === 1 ? earned.map((earning) => earning.label).join("") : "Money in"

export const freedText = (entry: { readonly freed: number; readonly every: string | null }): string =>
  entry.every === null ? "Nothing more to pay" : `+${money(entry.freed)} ${entry.every} to your Wish Farm from here on`
