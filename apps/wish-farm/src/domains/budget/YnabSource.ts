import { Effect, Layer } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import type { Category, CategoryGroup, ScheduledTransaction, YnabError } from "@sth-life/ynab/YnabClient.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import { BudgetSource, BudgetUnavailable } from "./Budget.ts"
import type { BudgetSchedule, BudgetTarget, WishCategory, WishGroup } from "./Snapshot.ts"

const fromMilliunits = (amount: number): Cents => cents(Math.abs(amount) / 10)

const isWishGroup = (group: CategoryGroup): boolean => group.name.startsWith("Wish")

const live = (group: CategoryGroup): boolean => !group.hidden && !group.deleted

const monthlyOf = (category: Category): number => {
  const target = category.goal_target ?? 0
  const every = Math.max(1, category.goal_cadence_frequency ?? 1)
  if (category.goal_cadence === 1) return target / every
  if (category.goal_cadence === 2) return (target * 52) / 12 / every

  return category.goal_cadence === 13 ? target / 12 / every : 0
}

const onceOf = (category: Category): BudgetTarget["once"] => {
  if (category.goal_target_month === null) return null
  if (![0, null].includes(category.goal_cadence)) return null

  return { day: Day.make(category.goal_target_month), amount: fromMilliunits(category.goal_target ?? 0) }
}

const targetsOf = (groups: ReadonlyArray<CategoryGroup>): ReadonlyArray<BudgetTarget> =>
  groups.filter(live).flatMap((group) =>
    group.categories
      .filter((category) => !category.hidden && !category.deleted)
      .filter((category) => category.goal_type === "NEED" || category.goal_type === "DEBT")
      .map((category) => ({
        categoryId: category.id,
        name: category.name,
        monthly: fromMilliunits(monthlyOf(category)),
        once: onceOf(category),
        wish: isWishGroup(group)
      }))
  )

const wishGroups: ReadonlyMap<string, WishGroup> = new Map([
  ["Wish Farm", "farm"],
  ["Wish List", "list"],
  ["Wishes Funded", "complete"]
])

const targetOf = (category: Category): WishCategory["target"] => {
  if (category.goal_target === null) return null
  if (category.goal_target === 0) return null

  return {
    amount: fromMilliunits(category.goal_target),
    by: category.goal_target_month === null ? null : Day.make(category.goal_target_month)
  }
}

const wishCategoriesOf = (groups: ReadonlyArray<CategoryGroup>): ReadonlyArray<WishCategory> =>
  groups.filter(live).flatMap((group) => {
    const kind = wishGroups.get(group.name)
    if (kind === undefined) return []

    return group.categories
      .filter((category) => !category.hidden && !category.deleted)
      .map((category) => ({
        categoryId: category.id,
        name: category.name,
        group: kind,
        target: targetOf(category),
        balance: cents(Math.max(0, category.balance) / 10)
      }))
  })

const scheduleOf =
  (wishCategories: ReadonlySet<string>) =>
  (scheduled: ScheduledTransaction): BudgetSchedule => ({
    id: scheduled.id,
    payee: scheduled.payee_name ?? "",
    amount: fromMilliunits(scheduled.amount),
    inflow: scheduled.amount > 0,
    frequency: scheduled.frequency,
    next: Day.make(scheduled.date_next),
    categoryId: scheduled.category_id,
    categoryName: scheduled.category_name ?? "",
    wish: wishCategories.has(scheduled.category_id ?? "")
  })

const unavailable = (error: YnabError) => new BudgetUnavailable({ reason: error.message })

export const YnabSource: Layer.Layer<BudgetSource, never, YnabClient> = Layer.effect(
  BudgetSource,
  Effect.gen(function* () {
    const ynab = yield* YnabClient

    const plans = Effect.fn("YnabSource.plans")(function* (token: string) {
      const found = yield* ynab.plans(token).pipe(Effect.mapError(unavailable))

      return found.map((plan) => ({ id: plan.id, name: plan.name, lastModified: plan.last_modified_on }))
    })

    const snapshot = Effect.fn("YnabSource.snapshot")(function* (token: string, planId: string) {
      const { groups, month, scheduled } = yield* Effect.all(
        {
          groups: ynab.categories(token, planId),
          month: ynab.currentMonth(token, planId),
          scheduled: ynab.scheduledTransactions(token, planId)
        },
        { concurrency: 3 }
      ).pipe(Effect.mapError(unavailable))
      const wishCategories = new Set(
        groups.filter(isWishGroup).flatMap((group) => group.categories.map((category) => category.id))
      )

      return {
        cash: cents(month.to_be_budgeted / 10),
        schedules: scheduled.filter((each) => !each.deleted).map(scheduleOf(wishCategories)),
        targets: targetsOf(groups),
        wishCategories: wishCategoriesOf(groups)
      }
    })

    return BudgetSource.of({ kind: "ynab", plans, snapshot })
  })
)
