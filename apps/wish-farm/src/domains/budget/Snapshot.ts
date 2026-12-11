import type { Day } from "@sth-life/kernel/Day.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents, SignedCents } from "../../kernel/Money.ts"

export type BudgetSchedule = {
  readonly id: string
  readonly payee: string
  readonly amount: Cents
  readonly inflow: boolean
  readonly frequency: string
  readonly next: Day
  readonly categoryId: string | null
  readonly categoryName: string
  readonly wish: boolean
  readonly memo: string
  readonly accountId: string
  readonly payeeId: string | null
}

export type BudgetAccount = { readonly id: string; readonly name: string; readonly transferPayeeId: string | null }

export type TargetDue =
  | { readonly _tag: "Monthly"; readonly day: number }
  | { readonly _tag: "Yearly"; readonly month: number; readonly day: number }

export type BudgetTarget = {
  readonly categoryId: string
  readonly name: string
  readonly amount: Cents
  readonly due: TargetDue | null
  readonly monthly: Cents
  readonly once: { readonly day: Day; readonly amount: Cents } | null
  readonly wish: boolean
}

export type Target = { readonly amount: Cents; readonly by: Day | null }

export type WishGroup = "farm" | "list" | "complete"

export type MonthMoney = { readonly month: Day; readonly assigned: number; readonly heldBefore: number }

export type WishCategory = {
  readonly categoryId: string
  readonly name: string
  readonly group: WishGroup
  readonly target: Target | null
  readonly balance: Cents
  readonly months: ReadonlyArray<MonthMoney>
}

export type BudgetCategory = {
  readonly categoryId: string
  readonly name: string
  readonly target: Target | null
  readonly months: ReadonlyArray<MonthMoney>
}

export type BudgetLine = {
  readonly lineId: string
  readonly day: Day
  readonly spent: SignedCents
  readonly memo: string
  readonly categoryId: string | null
}

export type BudgetSnapshot = {
  readonly cash: SignedCents
  readonly completeGroupId: string | null
  readonly accounts: ReadonlyArray<BudgetAccount>
  readonly schedules: ReadonlyArray<BudgetSchedule>
  readonly targets: ReadonlyArray<BudgetTarget>
  readonly wishCategories: ReadonlyArray<WishCategory>
  readonly categories: ReadonlyArray<BudgetCategory>
  readonly lines: ReadonlyArray<BudgetLine>
  readonly held: ReadonlyArray<Held>
}

export type Cadence =
  | { readonly _tag: "SemiMonthly" }
  | { readonly _tag: "Weekly"; readonly from: Day }
  | { readonly _tag: "Biweekly"; readonly from: Day }
  | { readonly _tag: "Monthly"; readonly day: number }
  | { readonly _tag: "Yearly"; readonly month: number; readonly day: number }
  | { readonly _tag: "Once"; readonly day: Day }

export type Planned = {
  readonly budgetId: string
  readonly name: string
  readonly cadence: Cadence
  readonly amount: Cents
}

export type PlannedIncome = Planned & { readonly next: Day }

export type PlannedExpense = Planned & { readonly categoryIds: ReadonlyArray<string> }

export type Held = { readonly categoryId: string; readonly balance: Cents }

export type PlanFromBudget = {
  readonly cash: SignedCents
  readonly incomes: ReadonlyArray<PlannedIncome>
  readonly expenses: ReadonlyArray<PlannedExpense>
  readonly held: ReadonlyArray<{ readonly categoryId: string; readonly amount: Cents }>
  readonly skipped: ReadonlyArray<string>
}

const dayOf = (day: Day): number => Number(day.slice(8, 10))

const monthOf = (day: Day): number => Number(day.slice(5, 7))

const cadenceOf = (schedule: BudgetSchedule): Cadence | null => {
  if (schedule.frequency === "twiceAMonth") return { _tag: "SemiMonthly" }

  if (schedule.frequency === "everyOtherWeek") return { _tag: "Biweekly", from: schedule.next }

  if (schedule.frequency === "weekly" && schedule.inflow) return { _tag: "Weekly", from: schedule.next }

  if (schedule.frequency === "monthly") return { _tag: "Monthly", day: dayOf(schedule.next) }

  if (schedule.frequency === "yearly")
    return { _tag: "Yearly", month: monthOf(schedule.next), day: dayOf(schedule.next) }

  return schedule.frequency === "never" ? { _tag: "Once", day: schedule.next } : null
}

const planned = (schedule: BudgetSchedule, name: string): ReadonlyArray<Planned> => {
  const cadence = cadenceOf(schedule)

  return cadence === null ? [] : [{ budgetId: schedule.id, name, cadence, amount: schedule.amount }]
}

const sharesCategory = (schedule: BudgetSchedule, outflows: ReadonlyArray<BudgetSchedule>): boolean =>
  outflows.filter((other) => other.categoryId === schedule.categoryId).length > 1

const nameOf = (schedule: BudgetSchedule, outflows: ReadonlyArray<BudgetSchedule>): string =>
  (sharesCategory(schedule, outflows) ? schedule.payee : schedule.categoryName).trim()

const rollup = (amount: number, categoryIds: ReadonlyArray<string>): ReadonlyArray<PlannedExpense> =>
  amount > 0
    ? [
        {
          budgetId: "targets",
          name: "Other budget targets",
          cadence: { _tag: "Monthly", day: 1 },
          amount: cents(amount),
          categoryIds
        }
      ]
    : []

const datedBill = (target: BudgetTarget): ReadonlyArray<PlannedExpense> => {
  if (target.due === null) return []

  if (target.amount <= 0) return []

  return [
    {
      budgetId: `target:${target.categoryId}`,
      name: target.name.trim(),
      cadence: target.due,
      amount: target.amount,
      categoryIds: [target.categoryId]
    }
  ]
}

const paidFrom = (schedule: BudgetSchedule): ReadonlyArray<string> =>
  schedule.categoryId === null ? [] : [schedule.categoryId]

const heldFor = (
  held: ReadonlyArray<Held>,
  expenses: ReadonlyArray<PlannedExpense>,
  assigned: ReadonlySet<string>
): PlanFromBudget["held"] => {
  const paying = new Set([...expenses.flatMap((expense) => expense.categoryIds), ...assigned])

  return held
    .filter((each) => paying.has(each.categoryId))
    .map((each) => ({ categoryId: each.categoryId, amount: each.balance }))
}

const counted = (target: BudgetTarget, scheduled: ReadonlySet<string>, assigned: ReadonlySet<string>): boolean => {
  if (target.wish) return false

  if (scheduled.has(target.categoryId)) return false

  return !assigned.has(target.categoryId)
}

export const planFrom = (
  snapshot: BudgetSnapshot,
  today: Day,
  assigned: ReadonlySet<string> = new Set()
): PlanFromBudget => {
  const schedules = snapshot.schedules.filter((schedule) => !schedule.wish)
  const outflows = schedules.filter((schedule) => !schedule.inflow)
  const scheduled = new Set(outflows.flatMap((schedule) => (schedule.categoryId === null ? [] : [schedule.categoryId])))
  const unscheduled = snapshot.targets.filter((target) => counted(target, scheduled, assigned))

  const onceTargets = unscheduled.flatMap((target) =>
    target.once === null || target.once.day < today
      ? []
      : [
          {
            budgetId: `target:${target.categoryId}`,
            name: target.name.trim(),
            cadence: { _tag: "Once" as const, day: target.once.day },
            amount: target.once.amount,
            categoryIds: [target.categoryId]
          }
        ]
  )

  const repeating = unscheduled.filter((target) => target.once === null)
  const dated = repeating.flatMap((target) => datedBill(target))
  const undated = unscheduled.filter((target) => datedBill(target).length === 0)
  const monthly = undated.reduce((sum, target) => sum + target.monthly, 0)
  const rolledUp = undated.filter((target) => target.monthly > 0).map((target) => target.categoryId)

  const expenses = [
    ...outflows.flatMap((schedule) =>
      planned(schedule, nameOf(schedule, outflows)).map((each) => ({ ...each, categoryIds: paidFrom(schedule) }))
    ),
    ...onceTargets,
    ...dated,
    ...rollup(Math.round(monthly), rolledUp)
  ]

  return {
    cash: snapshot.cash,
    incomes: schedules
      .filter((schedule) => schedule.inflow)
      .flatMap((schedule) =>
        planned(schedule, schedule.payee.trim()).map((each) => ({ ...each, next: schedule.next }))
      ),
    expenses,
    held: heldFor(snapshot.held, expenses, assigned),
    skipped: schedules
      .filter((schedule) => cadenceOf(schedule) === null)
      .map((schedule) => `${schedule.payee} (${schedule.frequency})`)
  }
}
