import { createHash } from "node:crypto"
import { Effect, Schema } from "effect"
import type {
  Account as YnabAccount,
  Category as YnabCategory,
  CategoryGroup as YnabGroup,
  Payee as YnabPayee,
  ScheduledTransaction,
  Transaction as YnabTransaction
} from "@sth-life/budget-contract/Budget.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { Day, addDays } from "@sth-life/kernel/Day.ts"
import {
  AccountId,
  CategoryGroupId,
  CategoryId,
  PayeeId,
  ScheduledTransactionId,
  TransactionId
} from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import { AccountKind, AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName, Currency, Position } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName, Target } from "../../domains/configuration/Category.ts"
import { events as configuration } from "../../domains/configuration/Events.ts"
import { events as transactions } from "../../domains/transactions/Events.ts"
import { ExternalId, Placement, Recorded } from "../../domains/transactions/Ledger.ts"
import type { SplitLine } from "../../domains/transactions/Ledger.ts"
import { DayOfMonth, Every, Schedule } from "../../domains/transactions/Schedule.ts"
import type { Repeat } from "../../domains/transactions/Schedule.ts"
import { Cleared, Flag, Memo, Payee } from "../../domains/transactions/Transaction.ts"
import type { YnabPlan } from "../../domains/ynab/Plan.ts"

export type Written = ReadonlyMap<string, string>

export type CopyPlan = { readonly events: ReadonlyArray<Event>; readonly written: Written }

const uuidOf = (hex: string): string =>
  [hex.slice(0, 8), hex.slice(8, 12), `7${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join("-")

export const nameId = (key: string): string => uuidOf(createHash("sha256").update(key).digest("hex"))

const internalGroups = new Set(["Internal Master Category", "Credit Card Payments", "Hidden Categories"])

const readyToAssign = "Inflow: Ready to Assign"

const startingBalance = "Starting Balance"

const fit = (text: string, length: number, fallback: string): string => {
  const trimmed = text.trim().slice(0, length)

  return trimmed === "" ? fallback : trimmed
}

const kindOf = (type: string): AccountKind => {
  if (type === "creditCard") return "credit_card"

  if (type === "checking") return "checking"

  if (type === "savings") return "savings"

  return type === "cash" ? "cash" : "other"
}

const flagOf = (color: string | null | undefined): Flag => (Schema.is(Flag)(color) ? color : "none")

const nextOf = (category: YnabCategory) => (category.goal_needs_whole_amount === false ? "refill" : "set_aside")

const targetDay = (category: YnabCategory): Day | null => {
  const date = category.goal_target_date ?? category.goal_target_month

  if (date === null || date === undefined) return null

  return Schema.is(Day)(date) ? date : null
}

const needTarget = (category: YnabCategory, amount: Milliunits): Target | null => {
  const next = nextOf(category)

  if (category.goal_cadence === 1) return { _tag: "Monthly", amount, dueDay: category.goal_day ?? 0, next }

  if (category.goal_cadence === 2) return { _tag: "Weekly", amount, weekday: category.goal_day ?? 0, next }
  const date = targetDay(category)

  if (date === null) return { _tag: "Custom", amount, behavior: next }

  return { _tag: "Yearly", amount, date, next }
}

export const targetOf = (category: YnabCategory): Target | null => {
  const amount = milliunits(category.goal_target ?? 0)

  if (category.goal_type === "NEED") return needTarget(category, amount)

  if (category.goal_type === "TB") return { _tag: "Custom", amount, behavior: "balance" }

  if (category.goal_type === "TBD") return { _tag: "Custom", amount, behavior: "balance" }

  if (category.goal_type === "MF") return { _tag: "Monthly", amount, dueDay: 0, next: "set_aside" }

  return null
}

const BudgetValue = Schema.Struct({ name: BudgetName, firstMonth: Month })

const AccountValue = Schema.Struct({
  id: AccountId,
  name: AccountName,
  kind: AccountKind,
  onBudget: Schema.Boolean,
  closed: Schema.Boolean,
  note: Schema.String,
  position: Position
})

const GroupValue = Schema.Struct({ id: CategoryGroupId, name: GroupName, hidden: Schema.Boolean, position: Position })

const CategoryValue = Schema.Struct({
  id: CategoryId,
  groupId: CategoryGroupId,
  name: CategoryName,
  hidden: Schema.Boolean,
  note: Schema.String,
  target: Schema.NullOr(Target),
  snoozed: Schema.NullOr(Month).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  position: Position
})

const PayeeValue = Schema.Struct({ id: PayeeId, name: Payee })
const AssignedValue = Schema.Struct({ categoryId: CategoryId, month: Month, amount: Milliunits })

const Side = Schema.Struct({
  id: TransactionId,
  accountId: AccountId,
  placement: Placement,
  cleared: Cleared,
  flag: Flag
})

const TransferValue = Schema.Struct({ date: Day, amount: Milliunits, memo: Memo, out: Side, in: Side })

const nothing = (): ReadonlyArray<Event> => []

type Kind<S extends Schema.Top> = {
  readonly prefix: string
  readonly schema: S
  readonly created: (value: S["Type"]) => ReadonlyArray<Event>
  readonly changed: (before: S["Type"], after: S["Type"]) => ReadonlyArray<Event>
  readonly removed: (before: S["Type"]) => ReadonlyArray<Event>
}

type Wanted<S extends Schema.Top> = { readonly key: string; readonly value: S["Type"] }

type Diffed = { readonly events: ReadonlyArray<Event>; readonly written: ReadonlyArray<readonly [string, string]> }

const toJson = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown))

const when = (condition: boolean, change: () => Event): ReadonlyArray<Event> => (condition ? [change()] : [])

const diff = <S extends Schema.Codec<unknown, unknown>>(
  kind: Kind<S>,
  wanted: ReadonlyArray<Wanted<S>>,
  written: Written
): Diffed => {
  const decode = Schema.decodeSync(Schema.fromJsonString(kind.schema))
  const keys = new Set(wanted.map((entry) => entry.key))
  const gone = [...written.entries()].filter(([key]) => key.startsWith(kind.prefix) && !keys.has(key))

  const changes = wanted.flatMap((entry) => {
    const json = toJson(entry.value)
    const before = written.get(entry.key)

    if (before === undefined) return kind.created(entry.value)

    if (before === json) return []

    return kind.changed(decode(before), entry.value)
  })

  return {
    events: [...changes, ...gone.flatMap(([, json]) => kind.removed(decode(json)))],
    written: wanted.map((entry) => [entry.key, toJson(entry.value)] as const)
  }
}

const budgetKind: Kind<typeof BudgetValue> = {
  prefix: "budget",
  schema: BudgetValue,
  created: (value) => [
    configuration.budgetCreated({ name: value.name, currency: Currency.make("CAD"), firstMonth: value.firstMonth })
  ],
  changed: (before, after) => when(before.name !== after.name, () => configuration.budgetRenamed({ name: after.name })),
  removed: nothing
}

const accountKind: Kind<typeof AccountValue> = {
  prefix: "account:",
  schema: AccountValue,
  created: (value) => [
    configuration.accountOpened({
      id: value.id,
      name: value.name,
      kind: value.kind,
      onBudget: value.onBudget,
      position: value.position
    }),
    ...when(value.note !== "", () => configuration.accountNoted({ id: value.id, note: value.note })),
    ...when(value.closed, () => configuration.accountClosed({ id: value.id }))
  ],
  changed: (before, after) => [
    ...when(before.name !== after.name, () => configuration.accountRenamed({ id: after.id, name: after.name })),
    ...when(before.note !== after.note, () => configuration.accountNoted({ id: after.id, note: after.note })),
    ...when(before.closed !== after.closed, () =>
      after.closed ? configuration.accountClosed({ id: after.id }) : configuration.accountReopened({ id: after.id })
    ),
    ...when(before.position !== after.position, () =>
      configuration.accountMoved({ id: after.id, position: after.position })
    )
  ],
  removed: (before) => when(!before.closed, () => configuration.accountClosed({ id: before.id }))
}

const groupKind: Kind<typeof GroupValue> = {
  prefix: "group:",
  schema: GroupValue,
  created: (value) => [
    configuration.groupAdded({ id: value.id, name: value.name, position: value.position }),
    ...when(value.hidden, () => configuration.groupHidden({ id: value.id }))
  ],
  changed: (before, after) => [
    ...when(before.name !== after.name, () => configuration.groupRenamed({ id: after.id, name: after.name })),
    ...when(before.hidden !== after.hidden, () =>
      after.hidden ? configuration.groupHidden({ id: after.id }) : configuration.groupShown({ id: after.id })
    ),
    ...when(before.position !== after.position, () =>
      configuration.groupMoved({ id: after.id, position: after.position })
    )
  ],
  removed: (before) => when(!before.hidden, () => configuration.groupHidden({ id: before.id }))
}

const targetChange = (id: CategoryId, target: Target | null): Event =>
  target === null ? configuration.targetRemoved({ id }) : configuration.targetSet({ id, target })

const snoozeChange = (id: CategoryId, month: Month | null): Event =>
  month === null ? configuration.targetWoken({ id }) : configuration.targetSnoozed({ id, month })

const categoryKind: Kind<typeof CategoryValue> = {
  prefix: "category:",
  schema: CategoryValue,
  created: (value) => [
    configuration.categoryAdded({ id: value.id, groupId: value.groupId, name: value.name, position: value.position }),
    ...when(value.note !== "", () => configuration.categoryNoted({ id: value.id, note: value.note })),
    ...when(value.hidden, () => configuration.categoryHidden({ id: value.id })),
    ...when(value.target !== null, () => targetChange(value.id, value.target)),
    ...when(value.snoozed !== null, () => snoozeChange(value.id, value.snoozed))
  ],
  changed: (before, after) => [
    ...when(before.name !== after.name, () => configuration.categoryRenamed({ id: after.id, name: after.name })),
    ...when(before.note !== after.note, () => configuration.categoryNoted({ id: after.id, note: after.note })),
    ...when(before.hidden !== after.hidden, () =>
      after.hidden ? configuration.categoryHidden({ id: after.id }) : configuration.categoryShown({ id: after.id })
    ),
    ...when(before.groupId !== after.groupId || before.position !== after.position, () =>
      configuration.categoryMoved({ id: after.id, groupId: after.groupId, position: after.position })
    ),
    ...when(toJson(before.target) !== toJson(after.target), () => targetChange(after.id, after.target)),
    ...when(before.snoozed !== after.snoozed, () => snoozeChange(after.id, after.snoozed))
  ],
  removed: (before) => when(!before.hidden, () => configuration.categoryHidden({ id: before.id }))
}

const payeeKind: Kind<typeof PayeeValue> = {
  prefix: "payee:",
  schema: PayeeValue,
  created: (value) => [transactions.payeeAdded({ id: value.id, name: value.name })],
  changed: (_, after) => [transactions.payeeRenamed({ id: after.id, name: after.name })],
  removed: nothing
}

const assignedKind: Kind<typeof AssignedValue> = {
  prefix: "assigned:",
  schema: AssignedValue,
  created: (value) => [transactions.moneyAssigned(value)],
  changed: (_, after) => [transactions.moneyAssigned(after)],
  removed: (before) => [transactions.moneyAssigned({ ...before, amount: milliunits(0) })]
}

const entryKind: Kind<typeof Recorded> = {
  prefix: "entry:",
  schema: Recorded,
  created: (value) => [transactions.transactionRecorded({ transaction: value })],
  changed: (before, after) => [
    transactions.transactionDeleted({ ids: [before.id] }),
    transactions.transactionRecorded({ transaction: after })
  ],
  removed: (before) => [transactions.transactionDeleted({ ids: [before.id] })]
}

const sideFollowUps = (side: typeof Side.Type): ReadonlyArray<Event> => [
  ...when(side.cleared !== "uncleared", () => transactions.transactionCleared({ ids: [side.id] })),
  ...when(side.flag !== "none", () => transactions.transactionFlagged({ ids: [side.id], flag: side.flag }))
]

const transferCreated = (value: typeof TransferValue.Type): ReadonlyArray<Event> => [
  transactions.transferRecorded({
    date: value.date,
    amount: value.amount,
    memo: value.memo,
    out: { id: value.out.id, accountId: value.out.accountId, placement: value.out.placement },
    in: { id: value.in.id, accountId: value.in.accountId, placement: value.in.placement }
  }),
  ...sideFollowUps(value.out),
  ...sideFollowUps(value.in)
]

const transferKind: Kind<typeof TransferValue> = {
  prefix: "transfer:",
  schema: TransferValue,
  created: transferCreated,
  changed: (before, after) => [transactions.transactionDeleted({ ids: [before.out.id] }), ...transferCreated(after)],
  removed: (before) => [transactions.transactionDeleted({ ids: [before.out.id] })]
}

const scheduleKind: Kind<typeof Schedule> = {
  prefix: "schedule:",
  schema: Schedule,
  created: (value) => [transactions.scheduleSaved({ schedule: value })],
  changed: (_, after) => [transactions.scheduleSaved({ schedule: after })],
  removed: (before) => [transactions.scheduleRemoved({ id: before.id })]
}

type Lookup = {
  readonly start: Month
  readonly startDay: Day
  readonly accounts: ReadonlyMap<string, YnabAccount>
  readonly onBudget: ReadonlySet<string>
  readonly categories: ReadonlySet<string>
  readonly inflow: ReadonlySet<string>
  readonly payees: ReadonlySet<string>
}

export const accountIdOf = (ynabId: string): AccountId => AccountId.make(nameId(`account:${ynabId}`))
const groupIdOf = (ynabId: string): CategoryGroupId => CategoryGroupId.make(nameId(`group:${ynabId}`))
export const categoryIdOf = (ynabId: string): CategoryId => CategoryId.make(nameId(`category:${ynabId}`))
const payeeIdOf = (ynabId: string): PayeeId => PayeeId.make(nameId(`payee:${ynabId}`))

export const copiedGroups = (plan: YnabPlan): ReadonlyArray<YnabGroup> =>
  plan.groups.filter((group) => !group.deleted && !internalGroups.has(group.name))

export const liveCategories = (group: YnabGroup): ReadonlyArray<YnabCategory> =>
  group.categories.filter((category) => !category.deleted)

const accountsWanted = (plan: YnabPlan): ReadonlyArray<Wanted<typeof AccountValue>> =>
  plan.accounts
    .filter((account) => !account.deleted)
    .map((account, at) => ({
      key: `account:${account.id}`,
      value: {
        id: accountIdOf(account.id),
        name: AccountName.make(fit(account.name, 50, "Account")),
        kind: kindOf(account.type),
        onBudget: account.on_budget,
        closed: account.closed,
        note: account.note ?? "",
        position: Position.make(at + 1)
      }
    }))

const groupsWanted = (plan: YnabPlan): ReadonlyArray<Wanted<typeof GroupValue>> =>
  copiedGroups(plan).map((group, at) => ({
    key: `group:${group.id}`,
    value: {
      id: groupIdOf(group.id),
      name: GroupName.make(fit(group.name, 50, "Group")),
      hidden: group.hidden,
      position: Position.make(at + 1)
    }
  }))

const snoozedOf = (category: YnabCategory): Month | null =>
  category.goal_snoozed_at === undefined || category.goal_snoozed_at === null
    ? null
    : monthKey(category.goal_snoozed_at)

const categoriesWanted = (plan: YnabPlan): ReadonlyArray<Wanted<typeof CategoryValue>> =>
  copiedGroups(plan).flatMap((group) =>
    liveCategories(group).map((category, at) => ({
      key: `category:${category.id}`,
      value: {
        id: categoryIdOf(category.id),
        groupId: groupIdOf(group.id),
        name: CategoryName.make(fit(category.name, 50, "Category")),
        hidden: category.hidden,
        note: category.note ?? "",
        target: targetOf(category),
        snoozed: snoozedOf(category),
        position: Position.make(at + 1)
      }
    }))
  )

const livePayees = (plan: YnabPlan): ReadonlyArray<YnabPayee> =>
  plan.payees.filter((payee) => !payee.deleted && payee.transfer_account_id === null)

const payeesWanted = (plan: YnabPlan): ReadonlyArray<Wanted<typeof PayeeValue>> =>
  livePayees(plan).map((payee) => ({
    key: `payee:${payee.id}`,
    value: { id: payeeIdOf(payee.id), name: Payee.make(fit(payee.name, 100, "Payee")) }
  }))

const monthKey = (month: string): Month => Month.make(month.slice(0, 7))

const carriedInto = (category: { readonly budgeted: number; readonly activity: number; readonly balance: number }) =>
  category.balance - category.budgeted - category.activity

const assignedWanted = (plan: YnabPlan, lookup: Lookup): ReadonlyArray<Wanted<typeof AssignedValue>> => {
  const opening = addMonths(lookup.start, -1)
  const copied = plan.months.filter((month) => monthKey(month.month) >= lookup.start)
  const first = copied.find((month) => monthKey(month.month) === lookup.start)

  const live = (category: { readonly id: string; readonly deleted: boolean }) =>
    !category.deleted && lookup.categories.has(category.id)

  const carried = (first?.categories ?? []).filter(live).map((category) => ({
    key: `assigned:${opening}:${category.id}`,
    value: { categoryId: categoryIdOf(category.id), month: opening, amount: milliunits(carriedInto(category)) }
  }))

  const budgeted = copied.flatMap((month) =>
    month.categories.filter(live).map((category) => ({
      key: `assigned:${monthKey(month.month)}:${category.id}`,
      value: {
        categoryId: categoryIdOf(category.id),
        month: monthKey(month.month),
        amount: milliunits(category.budgeted)
      }
    }))
  )

  return [...carried, ...budgeted].filter((entry) => entry.value.amount !== 0)
}

const budgetedOf = (lookup: Lookup, categoryId: string | null) => {
  if (categoryId === null) return null

  if (lookup.inflow.has(categoryId)) return { _tag: "ReadyToAssign" as const }

  return lookup.categories.has(categoryId) ? { _tag: "Category" as const, categoryId: categoryIdOf(categoryId) } : null
}

const placementOf = (lookup: Lookup, onBudget: boolean, categoryId: string | null): Placement => {
  if (!onBudget) return { _tag: "None" }

  return budgetedOf(lookup, categoryId) ?? { _tag: "None" }
}

const splitOf = (lookup: Lookup, transaction: YnabTransaction): Placement => {
  const lines: ReadonlyArray<SplitLine> = transaction.subtransactions
    .filter((sub) => !sub.deleted)
    .map((sub) => ({
      to: budgetedOf(lookup, sub.category_id) ?? { _tag: "ReadyToAssign" },
      amount: milliunits(sub.amount),
      memo: Memo.make((sub.memo ?? "").slice(0, 500))
    }))

  return { _tag: "Split", lines }
}

const onBudgetOf = (lookup: Lookup, accountId: string): boolean => lookup.onBudget.has(accountId)

const entryPlacement = (lookup: Lookup, transaction: YnabTransaction): Placement => {
  const onBudget = onBudgetOf(lookup, transaction.account_id)

  if (!onBudget) return { _tag: "None" }

  if (transaction.subtransactions.length > 0) return splitOf(lookup, transaction)

  return placementOf(lookup, onBudget, transaction.category_id)
}

const payeeOf = (lookup: Lookup, payeeId: string | null | undefined): PayeeId | null => {
  if (payeeId === null || payeeId === undefined) return null

  return lookup.payees.has(payeeId) ? payeeIdOf(payeeId) : null
}

const withId = (key: string, entry: Omit<Recorded, "id">): Recorded => ({
  ...entry,
  id: TransactionId.make(nameId(`${key}:${toJson(entry)}`))
})

const entryOf = (lookup: Lookup, transaction: YnabTransaction): Wanted<typeof Recorded> => {
  const key = `entry:${transaction.id}`

  return {
    key,
    value: withId(key, {
      accountId: accountIdOf(transaction.account_id),
      date: Day.make(transaction.date),
      payeeId: payeeOf(lookup, transaction.payee_id),
      amount: milliunits(transaction.amount),
      memo: Memo.make((transaction.memo ?? "").slice(0, 500)),
      flag: flagOf(transaction.flag_color),
      cleared: transaction.cleared ?? "uncleared",
      approved: transaction.approved ?? true,
      externalId: ExternalId.make(transaction.id),
      placement: entryPlacement(lookup, transaction)
    })
  }
}

const sideOf = (transaction: YnabTransaction, placement: Placement) => ({
  accountId: accountIdOf(transaction.account_id),
  placement,
  cleared: transaction.cleared ?? "uncleared",
  flag: flagOf(transaction.flag_color)
})

const isOut = (transaction: YnabTransaction, partner: YnabTransaction): boolean => {
  if (transaction.amount !== 0) return transaction.amount < 0

  return transaction.id < partner.id
}

const transferPlacements = (lookup: Lookup, out: YnabTransaction, incoming: YnabTransaction) => {
  const outOnBudget = onBudgetOf(lookup, out.account_id)
  const inOnBudget = onBudgetOf(lookup, incoming.account_id)
  const none: Placement = { _tag: "None" }

  if (outOnBudget === inOnBudget) return { out: none, in: none }

  return {
    out: placementOf(lookup, outOnBudget, out.category_id),
    in: placementOf(lookup, inOnBudget, incoming.category_id)
  }
}

const transferOf = (lookup: Lookup, out: YnabTransaction, incoming: YnabTransaction): Wanted<typeof TransferValue> => {
  const key = `transfer:${out.id}`
  const placements = transferPlacements(lookup, out, incoming)

  const base = {
    date: Day.make(out.date),
    amount: milliunits(Math.abs(out.amount)),
    memo: Memo.make((out.memo ?? "").slice(0, 500)),
    out: sideOf(out, placements.out),
    in: sideOf(incoming, placements.in)
  }

  const content = toJson(base)

  return {
    key,
    value: {
      ...base,
      out: { ...base.out, id: TransactionId.make(nameId(`${key}:out:${content}`)) },
      in: { ...base.in, id: TransactionId.make(nameId(`${key}:in:${content}`)) }
    }
  }
}

const copied =
  (lookup: Lookup) =>
  (transaction: YnabTransaction): boolean => {
    if (transaction.deleted) return false

    if (transaction.date < lookup.startDay) return false

    return lookup.accounts.has(transaction.account_id)
  }

const liveTransactions = (plan: YnabPlan, lookup: Lookup): ReadonlyArray<YnabTransaction> =>
  plan.transactions.filter(copied(lookup))

const partnerOf = (all: ReadonlyArray<YnabTransaction>, transaction: YnabTransaction) => {
  const partner = transaction.transfer_transaction_id ?? null

  if (partner === null) return undefined

  return all.find((other) => other.id === partner)
}

type Ledger = {
  readonly entries: ReadonlyArray<Wanted<typeof Recorded>>
  readonly transfers: ReadonlyArray<Wanted<typeof TransferValue>>
}

const ledgerWanted = (plan: YnabPlan, lookup: Lookup): Ledger => {
  const all = liveTransactions(plan, lookup)

  const paired = all.flatMap((transaction) => {
    const partner = partnerOf(all, transaction)

    return partner === undefined ? [] : [{ transaction, partner }]
  })

  const pairedIds = new Set(paired.map((pair) => pair.transaction.id))

  return {
    entries: all
      .filter((transaction) => !pairedIds.has(transaction.id))
      .map((transaction) => entryOf(lookup, transaction)),
    transfers: paired
      .filter((pair) => isOut(pair.transaction, pair.partner))
      .map((pair) => transferOf(lookup, pair.transaction, pair.partner))
  }
}

type Part = "cleared" | "uncleared"

const partOf = (cleared: Cleared): Part => (cleared === "uncleared" ? "uncleared" : "cleared")

const balanceOf = (account: YnabAccount, part: Part): number => {
  const cleared = account.cleared_balance ?? account.balance

  return part === "cleared" ? cleared : account.balance - cleared
}

const openingAmount = (plan: YnabPlan, lookup: Lookup, account: YnabAccount, part: Part): number => {
  const total = balanceOf(account, part)

  const since = liveTransactions(plan, lookup)
    .filter((transaction) => transaction.account_id === account.id)
    .filter((transaction) => partOf(transaction.cleared ?? "uncleared") === part)
    .reduce((sum, transaction) => sum + transaction.amount, 0)

  return total - since
}

const openingsWanted = (plan: YnabPlan, lookup: Lookup): ReadonlyArray<Wanted<typeof Recorded>> => {
  const payee = livePayees(plan).find((each) => each.name === startingBalance)
  const day = addDays(lookup.startDay, -1)
  const parts: ReadonlyArray<Part> = ["cleared", "uncleared"]

  return plan.accounts
    .filter((account) => !account.deleted)
    .flatMap((account) =>
      parts.map((part) => {
        const key = `entry:opening:${account.id}:${part}`

        return {
          key,
          value: withId(key, {
            accountId: accountIdOf(account.id),
            date: day,
            payeeId: payee === undefined ? null : payeeIdOf(payee.id),
            amount: milliunits(openingAmount(plan, lookup, account, part)),
            memo: Memo.make(""),
            flag: "none",
            cleared: part,
            approved: true,
            externalId: ExternalId.make(`opening:${account.id}:${part}`),
            placement: account.on_budget ? { _tag: "ReadyToAssign" } : { _tag: "None" }
          })
        }
      })
    )
    .filter((entry) => entry.value.amount !== 0)
}

const days = (every: number): Repeat => ({ _tag: "Days", every: Every.make(every) })
const weeks = (every: number): Repeat => ({ _tag: "Weeks", every: Every.make(every) })
const months = (every: number): Repeat => ({ _tag: "Months", every: Every.make(every) })

const repeats: ReadonlyMap<string, Repeat> = new Map<string, Repeat>([
  ["never", { _tag: "Once" }],
  ["daily", days(1)],
  ["weekly", weeks(1)],
  ["everyOtherWeek", weeks(2)],
  ["every4Weeks", weeks(4)],
  ["monthly", months(1)],
  ["everyOtherMonth", months(2)],
  ["every3Months", months(3)],
  ["every4Months", months(4)],
  ["twiceAYear", months(6)],
  ["yearly", months(12)],
  ["everyOtherYear", months(24)]
])

const twiceAMonth = (date: string): Repeat => {
  const day = Number(date.slice(8, 10))
  const first = day > 15 ? day - 15 : day

  return { _tag: "TwiceAMonth", first: DayOfMonth.make(first), second: DayOfMonth.make(Math.min(first + 15, 31)) }
}

const repeatOf = (scheduled: ScheduledTransaction): Repeat | undefined =>
  scheduled.frequency === "twiceAMonth" ? twiceAMonth(scheduled.date_first) : repeats.get(scheduled.frequency)

const schedulesWanted = (plan: YnabPlan, lookup: Lookup): ReadonlyArray<Wanted<typeof Schedule>> =>
  plan.scheduled
    .filter((scheduled) => !scheduled.deleted && lookup.accounts.has(scheduled.account_id))
    .flatMap((scheduled) => {
      const repeat = repeatOf(scheduled)

      if (repeat === undefined) return []
      const transfer = (scheduled.transfer_account_id ?? null) !== null

      return [
        {
          key: `schedule:${scheduled.id}`,
          value: Schedule.make({
            id: ScheduledTransactionId.make(nameId(`schedule:${scheduled.id}`)),
            accountId: accountIdOf(scheduled.account_id),
            payeeId: payeeOf(lookup, scheduled.payee_id),
            amount: milliunits(scheduled.amount),
            memo: Memo.make((scheduled.memo ?? "").slice(0, 500)),
            flag: flagOf(scheduled.flag_color),
            placement: transfer
              ? { _tag: "None" }
              : placementOf(lookup, onBudgetOf(lookup, scheduled.account_id), scheduled.category_id),
            repeat,
            start: Day.make(scheduled.date_next),
            ends: null
          })
        }
      ]
    })

const lookupOf = (plan: YnabPlan, start: Month): Lookup => {
  const inflow = plan.groups.flatMap((group) =>
    group.categories.filter((category) => category.name === readyToAssign).map((category) => category.id)
  )

  const live = plan.accounts.filter((account) => !account.deleted)

  return {
    start,
    startDay: Day.make(`${start}-01`),
    accounts: new Map(live.map((account) => [account.id, account])),
    onBudget: new Set(live.filter((account) => account.on_budget).map((account) => account.id)),
    categories: new Set(copiedGroups(plan).flatMap((group) => liveCategories(group).map((category) => category.id))),
    inflow: new Set(inflow),
    payees: new Set(livePayees(plan).map((payee) => payee.id))
  }
}

export const copyPlan = (plan: YnabPlan, start: Month, written: Written): CopyPlan => {
  const lookup = lookupOf(plan, start)
  const ledger = ledgerWanted(plan, lookup)

  const budget: ReadonlyArray<Wanted<typeof BudgetValue>> = [
    {
      key: "budget",
      value: { name: BudgetName.make(fit(plan.planName, 50, "Budget")), firstMonth: addMonths(start, -1) }
    }
  ]

  const parts = [
    diff(budgetKind, budget, written),
    diff(accountKind, accountsWanted(plan), written),
    diff(groupKind, groupsWanted(plan), written),
    diff(categoryKind, categoriesWanted(plan), written),
    diff(payeeKind, payeesWanted(plan), written),
    diff(assignedKind, assignedWanted(plan, lookup), written),
    diff(entryKind, [...openingsWanted(plan, lookup), ...ledger.entries], written),
    diff(transferKind, ledger.transfers, written),
    diff(scheduleKind, schedulesWanted(plan, lookup), written)
  ]

  return {
    events: parts.flatMap((part) => part.events),
    written: new Map(parts.flatMap((part) => part.written))
  }
}
