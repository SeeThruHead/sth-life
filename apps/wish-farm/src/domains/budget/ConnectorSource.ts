import { Effect, Layer } from "effect"
import { SecureRandom } from "effect/crypto"
import type { HttpClient } from "effect/http"
import type { RpcClient, RpcClientError } from "effect/rpc"
import { BudgetApi, CommandId } from "@sth-life/budget-contract/Budget.ts"
import type {
  Category,
  CategoryGroup,
  MonthDetail,
  ScheduledTransaction,
  Transaction
} from "@sth-life/budget-contract/Budget.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import type { Person } from "@sth-life/framework/Internal.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { monthsThrough } from "../../kernel/Calendar.ts"
import { cents, signedCents } from "../../kernel/Money.ts"
import type { Cents, SignedCents } from "../../kernel/Money.ts"
import { BudgetSource, BudgetUnavailable } from "./Budget.ts"
import type { Assigning, Ensuring } from "./Budget.ts"
import type {
  BudgetCategory,
  BudgetLine,
  BudgetSchedule,
  BudgetTarget,
  Held,
  TargetDue,
  MonthMoney,
  WishCategory,
  WishGroup
} from "./Snapshot.ts"
import type { Change } from "./Sync.ts"

const fromMilliunits = (amount: number): Cents => cents(Math.abs(amount) / 10)

const isWishGroup = (group: CategoryGroup): boolean => group.name.startsWith("Wish")

const live = (group: CategoryGroup): boolean => !group.hidden && !group.deleted

type Funded = { readonly month: string; readonly budgeted: number; readonly deleted: boolean }

const fundedFrom =
  (current: string) =>
  (each: Funded): boolean => {
    if (each.deleted) return false

    if (each.month <= current) return false

    return each.budgeted !== 0
  }

const furthestFunded = (months: ReadonlyArray<Funded>, current: string): string | undefined =>
  months
    .filter(fundedFrom(current))
    .map((each) => each.month)
    .toSorted()
    .at(-1)

type Balance = { readonly id: string; readonly balance: number; readonly deleted: boolean }

const heldIn = (categories: ReadonlyArray<Balance>): ReadonlyArray<Held> =>
  categories
    .filter((category) => !category.deleted && category.balance > 0)
    .map((category) => ({ categoryId: category.id, balance: cents(category.balance / 10) }))

const monthlyOf = (category: Category): number => {
  const target = category.goal_target ?? 0
  const every = Math.max(1, category.goal_cadence_frequency ?? 1)

  if (category.goal_cadence === 1) return target / every

  if (category.goal_cadence === 2) return (target * 52) / 12 / every

  return category.goal_cadence === 13 ? target / 12 / every : 0
}

const targetDate = (category: Category): string | null => category.goal_target_date ?? category.goal_target_month

const dayIn = (date: string | null): number => (date === null ? 31 : Number(date.slice(8, 10)))

const dueOf = (category: Category): TargetDue | null => {
  if ((category.goal_cadence_frequency ?? 1) !== 1) return null

  if (category.goal_cadence === 1) return { _tag: "Monthly", day: category.goal_day ?? dayIn(targetDate(category)) }
  const date = targetDate(category)

  if (category.goal_cadence !== 13) return null

  if (date === null) return null

  return { _tag: "Yearly", month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) }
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
        amount: fromMilliunits(category.goal_target ?? 0),
        due: dueOf(category),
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

export type BudgetCalls = RpcClient.FromGroup<typeof BudgetApi, RpcClientError.RpcClientError>

const unavailable = (error: { readonly message: string }) => new BudgetUnavailable({ reason: error.message })

const milliunits = (amount: number): number => amount * 10

const write = (calls: BudgetCalls, person: Person, commandId: CommandId, change: Change) => {
  if (change._tag === "MoveCategory")
    return calls.MoveCategory({ person, commandId, categoryId: change.categoryId, groupId: change.groupId })

  if (change._tag === "SetTarget")
    return calls.SetTarget({
      person,
      commandId,
      categoryId: change.categoryId,
      target: change.target === null ? null : { amount: milliunits(change.target.amount), date: change.target.by }
    })

  return calls.Unschedule({ person, commandId, scheduledId: change.id })
}

export const sourceOver = (calls: BudgetCalls, commandIds: Effect.Effect<CommandId>) => {
  const connect = Effect.fn("ConnectorSource.connect")(function* (person: Person, token: string) {
    return yield* calls.Connect({ person, token })
  }, Effect.mapError(unavailable))

  const disconnect = Effect.fn("ConnectorSource.disconnect")(function* (person: Person) {
    yield* calls.Disconnect({ person })
  }, Effect.mapError(unavailable))

  const snapshot = Effect.fn("ConnectorSource.snapshot")(function* (person: Person, since: Day | null) {
    const { groups, month, scheduled, accounts, funded } = yield* Effect.all(
      {
        groups: calls.Categories({ person }),
        accounts: calls.Accounts({ person }),
        month: calls.CurrentMonth({ person }),
        scheduled: calls.Scheduled({ person }),
        funded: calls.Months({ person })
      },
      { concurrency: 5 }
    )

    const ahead = furthestFunded(funded, month.month)

    const last =
      ahead === undefined
        ? { to_be_budgeted: month.to_be_budgeted, categories: groups.flatMap((group) => group.categories) }
        : yield* calls.MonthOf({ person, month: ahead })

    const counted = since === null ? [] : monthsThrough(since, Day.make(month.month))

    const months = yield* Effect.forEach(counted, (first) => calls.MonthOf({ person, month: first }), {
      concurrency: 4
    })

    const spending = yield* calls.Transactions({ person, since: since ?? month.month })

    const wishCategories = new Set(
      groups.filter(isWishGroup).flatMap((group) => group.categories.map((category) => category.id))
    )

    return {
      cash: signedCents((last.to_be_budgeted - overspentIn(groups)) / 10),
      held: heldIn(last.categories),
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

  const apply = Effect.fn("ConnectorSource.apply")(function* (person: Person, change: Change) {
    yield* Effect.annotateCurrentSpan({ "budget.change": change._tag })
    const ids = yield* commandIds
    yield* write(calls, person, ids, change)
  }, Effect.mapError(unavailable))

  const assign = Effect.fn("ConnectorSource.assign")(function* (person: Person, assigning: Assigning) {
    yield* calls.Assign({ person, ...assigning, commandId: CommandId.make(assigning.commandId) })
  }, Effect.mapError(unavailable))

  const ensureCategory = Effect.fn("ConnectorSource.ensureCategory")(function* (person: Person, ensuring: Ensuring) {
    const found = yield* calls.EnsureCategory({ person, ...ensuring, commandId: CommandId.make(ensuring.commandId) })

    return found.categoryId
  }, Effect.mapError(unavailable))

  return BudgetSource.of({ kind: "ynab", connect, disconnect, snapshot, apply, assign, ensureCategory })
}

const notInSuite = () => Effect.fail(new BudgetUnavailable({ reason: "YNAB isn't running in this suite" }))

export const unconnected = BudgetSource.of({
  kind: "ynab",
  connect: notInSuite,
  disconnect: notInSuite,
  snapshot: notInSuite,
  apply: notInSuite,
  assign: notInSuite,
  ensureCategory: notInSuite
})

export const ConnectorSource: Layer.Layer<BudgetSource, never, HttpClient.HttpClient | SecureRandom.SecureRandom> =
  Layer.effect(
    BudgetSource,
    Effect.gen(function* () {
      const secure = yield* SecureRandom.SecureRandom
      const commandIds = secure.uuidV7().pipe(Effect.map(CommandId.make))

      return yield* Internal.client("ynab", BudgetApi).pipe(
        Effect.match({ onFailure: () => unconnected, onSuccess: (calls) => sourceOver(calls, commandIds) })
      )
    })
  )
