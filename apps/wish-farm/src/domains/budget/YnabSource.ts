import { Effect, Layer, Schedule } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import type {
  Category,
  CategoryGroup,
  MonthDetail,
  ScheduledTransaction,
  Transaction,
  YnabError
} from "@sth-life/ynab/YnabClient.ts"
import { monthsThrough } from "../../kernel/Calendar.ts"
import { cents, signedCents } from "../../kernel/Money.ts"
import type { Cents, SignedCents } from "../../kernel/Money.ts"
import { BudgetSource, BudgetUnavailable } from "./Budget.ts"
import type {
  BudgetCategory,
  BudgetLine,
  BudgetSchedule,
  BudgetTarget,
  MonthMoney,
  WishCategory,
  WishGroup
} from "./Snapshot.ts"
import type { Change } from "./Sync.ts"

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

const inCents = (milliunits: number): number => Math.round(milliunits / 10)

const overspentIn = (groups: ReadonlyArray<CategoryGroup>): number =>
  groups
    .filter(live)
    .flatMap((group) => group.categories.filter((category) => !category.hidden && !category.deleted))
    .reduce((sum, category) => sum + Math.max(0, -category.balance), 0)

const historyOf =
  (months: ReadonlyArray<MonthDetail>) =>
  (categoryId: string): ReadonlyArray<MonthMoney> =>
    months.flatMap((detail) =>
      detail.categories
        .filter((category) => category.id === categoryId)
        .map((category) => ({
          month: Day.make(detail.month),
          assigned: inCents(category.budgeted),
          heldBefore: inCents(category.balance - category.budgeted - category.activity)
        }))
    )

const wishCategoriesOf = (
  groups: ReadonlyArray<CategoryGroup>,
  history: (categoryId: string) => ReadonlyArray<MonthMoney>
): ReadonlyArray<WishCategory> =>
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
        balance: cents(Math.max(0, category.balance) / 10),
        months: history(category.id)
      }))
  })

const notBudgeted = new Set(["Internal Master Category", "Credit Card Payments", "Hidden Categories"])

const categoriesOf = (
  groups: ReadonlyArray<CategoryGroup>,
  history: (categoryId: string) => ReadonlyArray<MonthMoney>
): ReadonlyArray<BudgetCategory> =>
  groups
    .filter((group) => live(group) && !isWishGroup(group) && !notBudgeted.has(group.name))
    .flatMap((group) =>
      group.categories
        .filter((category) => !category.hidden && !category.deleted)
        .map((category) => ({
          categoryId: category.id,
          name: category.name,
          target: targetOf(category),
          months: history(category.id)
        }))
    )

const spentIn = (milliunits: number): SignedCents => signedCents(-milliunits / 10)

const lineOf = (transaction: Transaction): ReadonlyArray<BudgetLine> => {
  const split = transaction.subtransactions.filter((line) => !line.deleted)
  if (split.length === 0)
    return [
      {
        lineId: transaction.id,
        day: Day.make(transaction.date),
        spent: spentIn(transaction.amount),
        memo: transaction.memo ?? "",
        categoryId: transaction.category_id
      }
    ]

  return split.map((line) => ({
    lineId: line.id,
    day: Day.make(transaction.date),
    spent: spentIn(line.amount),
    memo: line.memo ?? transaction.memo ?? "",
    categoryId: line.category_id
  }))
}

const linesOf = (transactions: ReadonlyArray<Transaction>): ReadonlyArray<BudgetLine> =>
  transactions
    .filter((transaction) => !transaction.deleted && transaction.transfer_account_id === null)
    .flatMap(lineOf)
    .filter((line) => line.memo.includes("#"))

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
    wish: wishCategories.has(scheduled.category_id ?? ""),
    memo: scheduled.memo ?? "",
    accountId: scheduled.account_id,
    payeeId: scheduled.payee_id ?? null
  })

const unavailable = (error: YnabError) => new BudgetUnavailable({ reason: error.message })

const transient = (error: YnabError): boolean => error.status === 0 || error.status === 429 || error.status >= 500

const patiently = <A>(effect: Effect.Effect<A, YnabError>): Effect.Effect<A, YnabError> =>
  effect.pipe(Effect.retry({ schedule: Schedule.exponential("1 second"), times: 3, while: transient }))

const milliunits = (amount: number): number => amount * 10

export const YnabSource: Layer.Layer<BudgetSource, never, YnabClient> = Layer.effect(
  BudgetSource,
  Effect.gen(function* () {
    const ynab = yield* YnabClient

    const plans = Effect.fn("YnabSource.plans")(function* (token: string) {
      const found = yield* ynab.plans(token).pipe(Effect.mapError(unavailable))

      return found.map((plan) => ({ id: plan.id, name: plan.name, lastModified: plan.last_modified_on }))
    })

    const snapshot = Effect.fn("YnabSource.snapshot")(function* (token: string, planId: string, since: Day | null) {
      const { groups, month, scheduled, accounts } = yield* Effect.all(
        {
          groups: ynab.categories(token, planId),
          accounts: ynab.accounts(token, planId),
          month: ynab.currentMonth(token, planId),
          scheduled: ynab.scheduledTransactions(token, planId)
        },
        { concurrency: 4 }
      )
      const counted = since === null ? [] : monthsThrough(since, Day.make(month.month))
      const months = yield* Effect.forEach(counted, (first) => ynab.month(token, planId, first), { concurrency: 4 })
      const spending = yield* ynab.transactions(token, planId, since ?? month.month)
      const wishCategories = new Set(
        groups.filter(isWishGroup).flatMap((group) => group.categories.map((category) => category.id))
      )

      return {
        cash: signedCents((month.to_be_budgeted - overspentIn(groups)) / 10),
        completeGroupId: groups.find((group) => live(group) && wishGroups.get(group.name) === "complete")?.id ?? null,
        accounts: accounts
          .filter((account) => !account.deleted && !account.closed)
          .map((account) => ({
            id: account.id,
            name: account.name,
            transferPayeeId: account.transfer_payee_id ?? null
          })),
        schedules: scheduled.filter((each) => !each.deleted).map(scheduleOf(wishCategories)),
        targets: targetsOf(groups),
        wishCategories: wishCategoriesOf(groups, historyOf(months)),
        categories: categoriesOf(groups, historyOf(months)),
        lines: linesOf(spending)
      }
    }, Effect.mapError(unavailable))

    const write = (token: string, planId: string, change: Change): Effect.Effect<unknown, YnabError> => {
      if (change._tag === "MoveCategory")
        return patiently(ynab.moveCategory(token, planId, change.categoryId, change.groupId))
      if (change._tag === "SetTarget")
        return patiently(
          ynab.setTarget(
            token,
            planId,
            change.categoryId,
            change.target === null ? null : { amount: milliunits(change.target.amount), date: change.target.by }
          )
        )

      return patiently(ynab.deleteScheduled(token, planId, change.id)).pipe(
        Effect.catchIf(
          (error) => error.status === 404,
          () => Effect.void
        )
      )
    }

    const apply = Effect.fn("YnabSource.apply")(function* (token: string, planId: string, change: Change) {
      yield* Effect.annotateCurrentSpan({ "ynab.change": change._tag })
      yield* write(token, planId, change)
    }, Effect.mapError(unavailable))

    return BudgetSource.of({ kind: "ynab", plans, snapshot, apply })
  })
)
